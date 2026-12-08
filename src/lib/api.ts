"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

// ---- Types ----

export interface ProfileStats {
  total: number;
  easy: number;
  medium: number;
  hard: number;
}
export interface TopicBadge {
  slug: string;
  tagName: string;
  problemsSolved: number;
  level?: "advanced" | "intermediate" | "fundamental";
}
export interface RecentSolved {
  slug: string;
  title: string;
  timestamp: number;
  lang: string;
}
export interface ContestRanking {
  attendedContestsCount: number;
  rating: number;
  globalRanking: number;
  totalParticipants: number;
  topPercentage: number;
  trendDirection?: string;
}
export interface ContestHistoryEntry {
  contest: { title: string; startTime: number };
  rating: number;
  ranking: number;
}
export interface ProfileData {
  username: string;
  syncedAt: string | null;
  stats: ProfileStats;
  ranking: number | null;
  streak: number;
  totalActiveDays: number;
  reputation: number;
  topicBadges: TopicBadge[];
  contestRanking: ContestRanking | null;
  contestHistory: ContestHistoryEntry[];
  recent: RecentSolved[];
  pasted: number[];
}

export interface ScoreBreakdown {
  topicGap: number;
  difficultyProgress: number;
  spacedRepetition: number;
  prerequisite: number;
  acceptanceRate: number;
  freshness: number;
  contextBonus?: number;
}
export interface Suggestion {
  slug: string;
  title: string;
  frontendId: number;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  acRate: number;
  topicTags: { name: string; slug: string }[];
  score: number;
  scoreBreakdown: ScoreBreakdown;
  cluster: "stayInLane" | "fillGap" | "stretch";
  rationale: string;
  decisionReasons?: string[];
  estimatedMinutes?: number;
  url: string;
}
export interface SuggestionResult {
  stayInLane: Suggestion[];
  fillGap: Suggestion[];
  stretch: Suggestion[];
  meta: {
    candidateCount: number;
    solvedCount: number;
    totalSolved: number;
    topicsTouched: number;
    generatedAt: string;
    durationMs: number;
    contextSummary?: string;
  };
}

export interface ProblemListItem {
  slug: string;
  title: string;
  frontendId: number;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  acRate: number;
  hasSolution: boolean;
  hasVideoSolution: boolean;
  topicTags: { name: string; slug: string }[];
  solved: boolean | null;
  url: string;
}
export interface ProblemListResp {
  items: ProblemListItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface ProblemCacheStatus {
  cached: number;
  topics: number;
  lastSyncedAt: string | null;
  durationMs: number | null;
}

// ---- Hooks ----

export function useProfile(username: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["profile", username],
    queryFn: async () => {
      if (!username) throw new Error("no username");
      const r = await fetch(`/api/leetcode/sync?username=${encodeURIComponent(username)}`);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error((await r.json()).error ?? "load failed");
      return (await r.json()) as ProfileData;
    },
    enabled: !!username && enabled,
    refetchInterval: 5 * 60 * 1000, // auto-poll every 5 min
  });
}

export function useSyncProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (username: string) => {
      const r = await fetch("/api/leetcode/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "sync failed");
      return data as ProfileData;
    },
    onSuccess: (data) => {
      qc.setQueryData(["profile", data.username], data);
      qc.invalidateQueries({ queryKey: ["suggestions", data.username] });
      qc.invalidateQueries({ queryKey: ["problems"] });
    },
  });
}

export function useSuggestions(
  username: string | undefined,
  context?: {
    availableMinutes?: number;
    focusMode?: string;
    energyLevel?: string;
    targetDays?: number;
  }
) {
  return useQuery({
    queryKey: [
      "suggestions",
      username,
      context?.availableMinutes,
      context?.focusMode,
      context?.energyLevel,
      context?.targetDays,
    ],
    queryFn: async () => {
      if (!username) throw new Error("no username");
      const params = new URLSearchParams({ username });
      if (context?.availableMinutes) params.set("minutes", String(context.availableMinutes));
      if (context?.focusMode) params.set("mode", context.focusMode);
      if (context?.energyLevel) params.set("energy", context.energyLevel);
      if (context?.targetDays) params.set("targetDays", String(context.targetDays));
      const r = await fetch(`/api/suggestions?${params.toString()}`);
      if (!r.ok) throw new Error((await r.json()).error ?? "suggestions failed");
      return (await r.json()) as SuggestionResult;
    },
    enabled: !!username,
  });
}

export function useProblems(params: {
  q?: string;
  topic?: string;
  difficulty?: string;
  solved?: "true" | "false" | "any";
  username?: string;
  page?: number;
  pageSize?: number;
}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.topic) sp.set("topic", params.topic);
  if (params.difficulty) sp.set("difficulty", params.difficulty);
  if (params.solved) sp.set("solved", params.solved);
  if (params.username) sp.set("username", params.username);
  if (params.page) sp.set("page", String(params.page));
  if (params.pageSize) sp.set("pageSize", String(params.pageSize));
  return useQuery({
    queryKey: ["problems", sp.toString()],
    queryFn: async () => {
      const r = await fetch(`/api/problems?${sp.toString()}`);
      if (!r.ok) throw new Error("problems fetch failed");
      return (await r.json()) as ProblemListResp;
    },
    enabled: true,
  });
}

export function useProblemCache() {
  return useQuery({
    queryKey: ["problemCache"],
    queryFn: async () => {
      const r = await fetch("/api/leetcode/sync-problems");
      if (!r.ok) throw new Error("cache status fetch failed");
      return (await r.json()) as ProblemCacheStatus;
    },
  });
}

// Sync problems (the big one - streams NDJSON progress)
export function useSyncProblems() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (onProgress: (p: { done: number; total: number }) => void) => {
      const r = await fetch("/api/leetcode/sync-problems", { method: "POST" });
      if (!r.ok || !r.body) throw new Error("sync-problems failed");
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let final: { problems: number; topics: number; durationMs: number } | null = null;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const msg = JSON.parse(line);
            if (msg.type === "progress") onProgress(msg);
            else if (msg.type === "done") final = msg;
            else if (msg.type === "error") throw new Error(msg.message);
          } catch {}
        }
      }
      qc.invalidateQueries({ queryKey: ["problemCache"] });
      qc.invalidateQueries({ queryKey: ["problems"] });
      return final;
    },
  });
}

// Ingest paste (problem IDs)
export function useIngest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      username,
      ids,
      source = "PASTED",
    }: {
      username: string;
      ids: number[];
      source?: "PASTED" | "EXTENSION";
    }) => {
      const r = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, problems: ids, source }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "ingest failed");
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["profile", vars.username] });
      qc.invalidateQueries({ queryKey: ["suggestions", vars.username] });
      qc.invalidateQueries({ queryKey: ["problems"] });
      qc.invalidateQueries({ queryKey: ["mastery", vars.username] });
      qc.invalidateQueries({ queryKey: ["solved-history", vars.username] });
    },
  });
}

export function useHint(slug: string | undefined) {
  return useQuery({
    queryKey: ["hint", slug],
    queryFn: async () => {
      if (!slug) throw new Error("no slug");
      const r = await fetch(`/api/llm/hint?slug=${encodeURIComponent(slug)}`);
      if (!r.ok) throw new Error("hint fetch failed");
      return await r.json();
    },
    enabled: !!slug,
  });
}

// ---- LLM insights ----

export interface LLMInsight {
  type: "strength" | "weakness" | "observation" | "recommendation";
  category: string;
  text: string;
}
export interface LLMSuggestion {
  slug: string;
  frontendId: number | null;
  title: string;
  difficulty: "EASY" | "MEDIUM" | "HARD" | null;
  reason: string;
  priority: "high" | "medium" | "low";
  topicTags: { name: string; slug: string }[];
  url: string;
}
export interface TopicTreeNode {
  topic: string;
  slug: string;
  solvedCount: number;
  status: "mastered" | "proficient" | "developing" | "weak" | "untouched";
  children: TopicTreeNode[];
}
export interface LLMResponse {
  summary: string;
  insights: LLMInsight[];
  suggestions: LLMSuggestion[];
  recommendations: { doNext: string[]; avoid: string[]; focus: string[] };
  studyPlan: { thisWeek: string[]; thisMonth: string[] };
  topicTree: TopicTreeNode[];
  generatedAt: string;
  source: "stub" | "llm";
  _context?: {
    totalSolved: number;
    easySolved: number;
    mediumSolved: number;
    hardSolved: number;
    topicsTouched: number;
    syncedAt: string | null;
  };
  _debug?: { systemPromptLength: number; systemPromptPreview: string; hasLLMConfigured: boolean };
}

export interface LLMRecommendedTopic {
  slug: string;
  name: string;
  reason: string;
}

export interface LLMNextTopicsResp {
  aiGenerated: boolean;
  topics: LLMRecommendedTopic[];
  source: string;
  model?: string;
  durationMs: number;
}

export function clearAICoachCache(username: string) {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(`leetgrid_ai_cache_${username}`);
      localStorage.removeItem(`leetgrid_ai_next_topics_cache_${username}`);
    } catch {}
  }
}

export function useLLMNextTopics(username: string | undefined, totalSolved?: number) {
  return useQuery({
    queryKey: ["llm-next-topics", username, totalSolved],
    queryFn: async () => {
      if (!username) throw new Error("no username");

      const cacheKey = `leetgrid_ai_next_topics_cache_${username}`;
      if (typeof window !== "undefined") {
        try {
          const cachedRaw = localStorage.getItem(cacheKey);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (
              cached &&
              cached.data &&
              typeof cached.totalSolved === "number" &&
              (totalSolved == null || totalSolved <= cached.totalSolved)
            ) {
              return cached.data as LLMNextTopicsResp;
            }
          }
        } catch {}
      }

      const r = await fetch("/api/llm/next-topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      if (!r.ok) throw new Error("llm next-topics fetch failed");
      const data = (await r.json()) as LLMNextTopicsResp;

      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(
            cacheKey,
            JSON.stringify({
              username,
              totalSolved: totalSolved ?? 0,
              savedAt: new Date().toISOString(),
              data,
            })
          );
        } catch {}
      }

      return data;
    },
    enabled: !!username,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60 * 24,
  });
}

export function useLLMInsights(username: string | undefined, totalSolved?: number) {
  return useQuery({
    queryKey: ["llm-insights", username, totalSolved],
    queryFn: async () => {
      if (!username) throw new Error("no username");

      const cacheKey = `leetgrid_ai_cache_${username}`;
      if (typeof window !== "undefined") {
        try {
          const cachedRaw = localStorage.getItem(cacheKey);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            // If cached response exists and totalSolved has not increased:
            // return cached data directly from device storage without prompt re-generation
            if (
              cached &&
              cached.data &&
              typeof cached.totalSolved === "number" &&
              (totalSolved == null || totalSolved <= cached.totalSolved)
            ) {
              return cached.data as LLMResponse;
            }
          }
        } catch {}
      }

      const r = await fetch(`/api/llm/insights?username=${encodeURIComponent(username)}`);
      if (!r.ok) throw new Error("llm insights fetch failed");
      const data = (await r.json()) as LLMResponse;

      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(
            cacheKey,
            JSON.stringify({
              username,
              totalSolved: totalSolved ?? data._context?.totalSolved ?? 0,
              savedAt: new Date().toISOString(),
              data,
            })
          );
        } catch {}
      }

      return data;
    },
    enabled: !!username,
    staleTime: Infinity, // never re-request simply on tab switch
    gcTime: 1000 * 60 * 60 * 24, // keep in query memory for 24h
  });
}

export function useLLMUpdate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      username,
      event,
    }: {
      username: string;
      event: { type: "solve" | "paste" | "sync"; detail: string };
    }) => {
      const r = await fetch("/api/llm/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, event }),
      });
      if (!r.ok) throw new Error("llm update failed");
      return (await r.json()) as LLMResponse;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["llm-insights", vars.username] });
      qc.invalidateQueries({ queryKey: ["llm-next-topics", vars.username] });
    },
  });
}

// ---- Calendar heatmap ----

export interface CalendarDay {
  date: string;
  count: number;
  leetcode: number;
  pasted: number;
  recent: number;
  extension: number;
}
export interface CalendarResp {
  username: string;
  days: CalendarDay[];
  totalInWindow: number;
  activeDays: number;
  maxInDay: number;
  windowDays: number;
  streak: number;
  totalActiveDays: number;
  source: "official" | "derived";
  hasOfficialCalendar: boolean;
}

export function useCalendar(username: string | undefined, days = 365) {
  return useQuery({
    queryKey: ["calendar", username, days],
    queryFn: async () => {
      if (!username) throw new Error("no username");
      const r = await fetch(
        `/api/calendar?username=${encodeURIComponent(username)}&days=${days}`
      );
      if (!r.ok) throw new Error("calendar fetch failed");
      return (await r.json()) as CalendarResp;
    },
    enabled: !!username,
  });
}

// ---- Mastery estimate ----

export interface MasteryTopic {
  slug: string;
  name: string;
  level: "novice" | "developing" | "proficient" | "mastered";
  solved: number;
  total: number;
  masteryNeeded: number;
  remaining: number;
  daysAtTarget: number | null;
  masteryPct: number;
  leetcodeLevel: string | null;
}
export interface MasteryResp {
  username: string;
  dailyTarget: number;
  masteryThreshold: number;
  topics: MasteryTopic[];
  overall: {
    totalProblems: number;
    totalSolved: number;
    masteryNeeded: number;
    remaining: number;
    daysAtTarget: number;
    masteryPct: number;
    mastered: number;
    proficient: number;
    developing: number;
    novice: number;
    totalTopics: number;
  };
}

export function useMastery(username: string | undefined, dailyTarget: number) {
  return useQuery({
    queryKey: ["mastery", username, dailyTarget],
    queryFn: async () => {
      if (!username) throw new Error("no username");
      const r = await fetch(
        `/api/mastery?username=${encodeURIComponent(username)}&dailyTarget=${dailyTarget}`
      );
      if (!r.ok) throw new Error("mastery fetch failed");
      return (await r.json()) as MasteryResp;
    },
    enabled: !!username,
  });
}

// ---- Goals ----

export interface Goal {
  id: string;
  kind: string;
  target: number;
  scope: string | null;
  label: string | null;
  deadline: string | null;
  completedAt: string | null;
  createdAt: string;
  current: number;
  pct: number;
  completed: boolean;
  remaining: number;
}
export interface GoalsResp {
  username: string;
  goals: Goal[];
  availableKinds: string[];
}

export function useGoals(username: string | undefined) {
  return useQuery({
    queryKey: ["goals", username],
    queryFn: async () => {
      if (!username) throw new Error("no username");
      const r = await fetch(`/api/goals?username=${encodeURIComponent(username)}`);
      if (!r.ok) throw new Error("goals fetch failed");
      return (await r.json()) as GoalsResp;
    },
    enabled: !!username,
  });
}

export function useCreateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      username: string;
      kind: string;
      target: number;
      scope?: string | null;
      label?: string | null;
      deadline?: string | null;
    }) => {
      const r = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "create failed");
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["goals", vars.username] });
    },
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ username, id }: { username: string; id: string }) => {
      const r = await fetch(`/api/goals?username=${encodeURIComponent(username)}&id=${id}`, {
        method: "DELETE",
      });
      if (!r.ok) throw new Error("delete failed");
      return r.json();
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["goals", vars.username] });
    },
  });
}

// ---- Sync logs ----

export interface SyncLogEntry {
  id: string;
  kind: string;
  status: string;
  durationMs: number;
  detail: string | null;
  createdAt: string;
}
export interface SyncLogsResp {
  username: string;
  logs: SyncLogEntry[];
  stats: {
    total: number;
    ok: number;
    error: number;
    byKind: Record<string, number>;
    avgDurationMs: number;
    lastError: SyncLogEntry | null;
  };
}

export function useSyncLogs(username: string | undefined, limit = 100) {
  return useQuery({
    queryKey: ["sync-logs", username, limit],
    queryFn: async () => {
      if (!username) throw new Error("no username");
      const r = await fetch(
        `/api/sync-logs?username=${encodeURIComponent(username)}&limit=${limit}`
      );
      if (!r.ok) throw new Error("sync-logs fetch failed");
      return (await r.json()) as SyncLogsResp;
    },
    enabled: !!username,
  });
}

export function useClearSyncLogs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (username: string) => {
      const r = await fetch(
        `/api/sync-logs?username=${encodeURIComponent(username)}`,
        { method: "DELETE" }
      );
      if (!r.ok) throw new Error("clear failed");
      return r.json();
    },
    onSuccess: (_, username) => {
      qc.invalidateQueries({ queryKey: ["sync-logs", username] });
    },
  });
}

// ---- Solved history ----

export interface SolvedHistoryItem {
  id: string;
  slug: string;
  frontendId: number | null;
  title: string | null;
  difficulty: "EASY" | "MEDIUM" | "HARD" | null;
  topicTags: { name: string; slug: string }[];
  acRate: number | null;
  source: "RECENT" | "PASTED" | "EXTENSION";
  language?: string | null;
  runtime?: string | null;
  memory?: string | null;
  runtimePercentile?: number | null;
  memoryPercentile?: number | null;
  code?: string | null;
  solvedAt: string;
  url: string;
}
export interface SolvedHistoryResp {
  username: string;
  items: SolvedHistoryItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  bySource: { RECENT: number; PASTED: number; EXTENSION: number };
  byLanguage?: Record<string, number>;
  officialLanguageStats?: Array<{ languageName: string; problemsSolved: number }>;
}

export function useSolvedHistory(
  username: string | undefined,
  opts: { page?: number; pageSize?: number; source?: string } = {}
) {
  const sp = new URLSearchParams();
  if (opts.page) sp.set("page", String(opts.page));
  if (opts.pageSize) sp.set("pageSize", String(opts.pageSize));
  if (opts.source) sp.set("source", opts.source);
  return useQuery({
    queryKey: ["solved-history", username, sp.toString()],
    queryFn: async () => {
      if (!username) throw new Error("no username");
      const r = await fetch(
        `/api/solved-history?username=${encodeURIComponent(username)}&${sp.toString()}`
      );
      if (!r.ok) throw new Error("solved-history fetch failed");
      return (await r.json()) as SolvedHistoryResp;
    },
    enabled: !!username,
  });
}

// ---- Export / Reset ----

export function useExportData() {
  return useMutation({
    mutationFn: async (username: string) => {
      const r = await fetch(`/api/export?username=${encodeURIComponent(username)}`);
      if (!r.ok) throw new Error("export failed");
      const blob = await r.blob();
      // Extract filename from Content-Disposition
      const cd = r.headers.get("Content-Disposition") ?? "";
      const match = cd.match(/filename="([^"]+)"/);
      const filename = match?.[1] ?? `leetgrid-${username}.json`;
      // Trigger download
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return { filename };
    },
  });
}

export function useResetData() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (username: string) => {
      const r = await fetch(`/api/reset?username=${encodeURIComponent(username)}`, {
        method: "DELETE",
      });
      if (!r.ok) throw new Error("reset failed");
      return r.json();
    },
    onSuccess: (_, username) => {
      qc.invalidateQueries({ queryKey: ["profile", username] });
      qc.invalidateQueries({ queryKey: ["suggestions", username] });
      qc.invalidateQueries({ queryKey: ["goals", username] });
      qc.invalidateQueries({ queryKey: ["solved-history", username] });
      qc.invalidateQueries({ queryKey: ["sync-logs", username] });
      qc.invalidateQueries({ queryKey: ["calendar", username] });
      qc.invalidateQueries({ queryKey: ["mastery", username] });
    },
  });
}
