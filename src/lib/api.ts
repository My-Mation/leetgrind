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
export interface ProfileData {
  username: string;
  syncedAt: string | null;
  stats: ProfileStats;
  ranking: number | null;
  streak: number;
  totalActiveDays: number;
  reputation: number;
  topicBadges: TopicBadge[];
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

export function useSuggestions(username: string | undefined) {
  return useQuery({
    queryKey: ["suggestions", username],
    queryFn: async () => {
      if (!username) throw new Error("no username");
      const r = await fetch(`/api/suggestions?username=${encodeURIComponent(username)}`);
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
      source = "PASTE",
    }: {
      username: string;
      ids: number[];
      source?: "PASTE" | "EXTENSION";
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
