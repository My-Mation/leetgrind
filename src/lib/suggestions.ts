// Suggestion algorithm — the brain.
//
// Multi-factor weighted scoring (0-100 per problem). Every suggested problem
// carries a score breakdown so the UI can show WHY it was picked.
//
// Factors:
//   topicGap            (0..30)  problem is in a topic the user has barely touched
//   difficultyProgress  (0..20)  matches the next difficulty the user is ready for
//   spacedRepetition    (0..15)  re-suggest topics gone cold (>14d since last solve)
//   prerequisite        (0..15)  prerequisites are met (or topic has none)
//   acceptanceRate      (0..10)  avoid extremes (<25% or >90%)
//   freshness           (0..10)  prefer problems we have no record of attempting
//
// Clusters:
//   stayInLane: 3 — continue in topics solved in the last 7 days, next difficulty
//   fillGap:    5 — top by topicGap + difficultyProgress + acceptanceRate
//   stretch:    2 — HARD problems with high prereq + topic gap

import type { Problem, TopicStat, SolvedMarker } from "@prisma/client";

export interface TopicTag {
  name: string;
  slug: string;
}

export interface ParsedProblem extends Omit<Problem, "topicTagsJson"> {
  topicTags: TopicTag[];
}

export type FocusMode = "interview-sprint" | "weakness-repair" | "daily-warmup";
export type EnergyLevel = "low" | "medium" | "high";

export interface UserContext {
  availableMinutes?: number;
  focusMode?: FocusMode;
  energyLevel?: EnergyLevel;
  targetDays?: number;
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
  topicTags: TopicTag[];
  score: number;
  scoreBreakdown: ScoreBreakdown;
  cluster: "stayInLane" | "fillGap" | "stretch";
  rationale: string;
  decisionReasons: string[];
  estimatedMinutes: number;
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
    contextSummary: string;
  };
}

// ---- Prerequisite graph (slug -> list of prerequisite slugs) ----
// Built from common Leetcode pedagogy. A problem gets credit if the user has
// solved >= THRESHOLD problems in EACH prerequisite topic.
const PREREQUISITES: Record<string, string[]> = {
  "two-pointers": ["array"],
  "sliding-window": ["array", "two-pointers"],
  "prefix-sum": ["array", "hash-table"],
  "binary-search": ["array"],
  "divide-and-conquer": ["binary-search"],
  "linked-list": ["array"],
  tree: ["recursion"],
  "binary-search-tree": ["tree"],
  trie: ["tree"],
  heap: ["tree"],
  "monotonic-stack": ["stack"],
  "monotonic-queue": ["queue"],
  "breadth-first-search": ["graph", "queue"],
  "depth-first-search": ["graph", "recursion"],
  backtracking: ["recursion"],
  "dynamic-programming": ["recursion", "array"],
  "union-find": ["graph"],
  "topological-sort": ["graph", "depth-first-search"],
  "segment-tree": ["tree", "binary-search"],
  "binary-indexed-tree": ["tree"],
  "shortest-path": ["breadth-first-search"],
  "string-matching": ["string"],
  rolling: ["string", "hash-table"],
  "hash-table": ["array"],
  recursion: ["array"],
  stack: ["array"],
  queue: ["array"],
  "counting-sort": ["array"],
  "bucket-sort": ["array"],
  "merge-k-sorted-lists": ["linked-list", "heap"],
  "quickselect": ["array", "divide-and-conquer"],
  "binary-tree": ["tree"],
  "binary-tree-dfs": ["tree", "depth-first-search"],
  "binary-tree-bfs": ["tree", "breadth-first-search"],
  "binary-search-tree-ii": ["binary-search-tree"],
  "reservoir-sampling": ["array"],
  "iterator": ["design"],
  "memoization": ["dynamic-programming"],
};

const PREREQ_THRESHOLD = 3; // user must have >=3 solved in prereq topic

// ---- Difficulty progression rules ----
// Given a topic's solved count and difficulty mix, what difficulty is next?
// We don't know exact solved difficulty mix per topic (only total per topic
// from tagBadges). So we use the user's global difficulty distribution to
// infer: if user has solved few hards globally, stay easy/medium on weak topics.

function expectedDifficulty(
  topicSolvedCount: number,
  globalEasy: number,
  globalMedium: number,
  globalHard: number
): "EASY" | "MEDIUM" | "HARD" {
  // If user has barely touched this topic, start with EASY
  if (topicSolvedCount === 0) return "EASY";
  if (topicSolvedCount < 3) return "EASY";
  if (topicSolvedCount < 8) return "MEDIUM";
  return "HARD";
}

// ---- Sigmoid helpers ----
function clamp(n: number, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, n));
}
function sigmoid(x: number, k = 1, x0 = 0) {
  return 1 / (1 + Math.exp(-k * (x - x0)));
}

// ---- Main entry ----

export interface AlgoInput {
  allProblems: ParsedProblem[];
  topicStats: TopicStat[];
  solvedSlugs: Set<string>;
  solvedByTopic: Map<string, number>; // topicSlug -> solved count (from tagBadges)
  lastSolveByTopic: Map<string, number>; // topicSlug -> ms timestamp of last solve (from markers)
  user: {
    username: string;
    totalSolved: number;
    easySolved: number;
    mediumSolved: number;
    hardSolved: number;
  };
  context?: UserContext;
}

const ESTIMATED_MINUTES_BY_DIFF: Record<string, number> = {
  EASY: 15,
  MEDIUM: 30,
  HARD: 50,
};

function computeContextBonus(
  difficulty: string,
  topicGap: number,
  spacedRepetition: number,
  prerequisite: number,
  context: Required<UserContext>
): { bonus: number; reasons: string[]; estimatedMinutes: number } {
  const estimatedMinutes = ESTIMATED_MINUTES_BY_DIFF[difficulty] ?? 30;
  let bonus = 0;
  const reasons: string[] = [];

  // 1. Time-budget fit
  if (estimatedMinutes <= context.availableMinutes) {
    bonus += 6;
    reasons.push(`Fits ${context.availableMinutes}m budget (~${estimatedMinutes}m est.)`);
  } else {
    bonus -= 14;
    reasons.push(`Over ${context.availableMinutes}m budget (~${estimatedMinutes}m est.)`);
  }

  // 2. Energy-level fit
  if (context.energyLevel === "low") {
    if (difficulty === "EASY") {
      bonus += 8;
      reasons.push("Low energy match: builds momentum with Easy");
    } else if (difficulty === "HARD") {
      bonus -= 14;
      reasons.push("Deprioritized for low energy session");
    }
  } else if (context.energyLevel === "medium") {
    if (difficulty === "MEDIUM") {
      bonus += 6;
      reasons.push("Matches medium energy focus");
    }
  } else if (context.energyLevel === "high") {
    if (difficulty === "HARD") {
      bonus += 9;
      reasons.push("High energy match: tackles Hard stretch");
    } else if (difficulty === "MEDIUM") {
      bonus += 4;
    }
  }

  // 3. Focus mode & interview urgency
  if (context.focusMode === "weakness-repair") {
    const gapBoost = Math.round(topicGap * 0.25);
    bonus += gapBoost;
    if (gapBoost >= 5) reasons.push("Weakness-repair boost for low-mastery topic");
  } else if (context.focusMode === "interview-sprint") {
    const urgent = context.targetDays <= 14;
    if (difficulty === "MEDIUM" && prerequisite >= 10) {
      bonus += urgent ? 10 : 6;
      reasons.push(
        urgent
          ? `Urgent sprint (${context.targetDays}d left): high-yield Medium`
          : "Interview sprint: high-yield Medium"
      );
    }
  } else if (context.focusMode === "daily-warmup") {
    const reviewBoost = Math.round(spacedRepetition * 0.3);
    bonus += reviewBoost;
    if (difficulty !== "HARD") bonus += 3;
    if (reviewBoost >= 3) reasons.push("Warmup priority: spaced-repetition refresh");
  }

  return {
    bonus: clamp(bonus, -20, 20),
    reasons,
    estimatedMinutes,
  };
}

export function generateSuggestions(input: AlgoInput): SuggestionResult {
  const t0 = Date.now();
  const {
    allProblems,
    topicStats,
    solvedSlugs,
    solvedByTopic,
    lastSolveByTopic,
    user,
    context,
  } = input;

  const activeContext: Required<UserContext> = {
    availableMinutes: context?.availableMinutes ?? 45,
    focusMode: context?.focusMode ?? "interview-sprint",
    energyLevel: context?.energyLevel ?? "medium",
    targetDays: context?.targetDays ?? 30,
  };

  // Compute global topic stats
  const maxSolved = Math.max(1, ...topicStats.map((t) => t.solvedCount));
  const avgSolved =
    topicStats.length > 0
      ? topicStats.reduce((s, t) => s + t.solvedCount, 0) / topicStats.length
      : 0;

  // Filter out: paid problems and already-solved problems
  const withTags = allProblems.filter(
    (p) => !p.isPaidOnly && !solvedSlugs.has(p.titleSlug) && p.topicTags.length > 0
  );
  const candidates = withTags.length > 0 ? withTags : allProblems.filter(
    (p) => !p.isPaidOnly && !solvedSlugs.has(p.titleSlug)
  );

  const now = Date.now();
  const scored: Suggestion[] = [];

  for (const p of candidates) {
    // Aggregate stats for this problem's topics
    const topicSolvedCounts = p.topicTags.length > 0
      ? p.topicTags.map((t) => solvedByTopic.get(t.slug) ?? 0)
      : [0];
    const minTopicSolved = Math.min(...topicSolvedCounts);
    const avgTopicSolved = topicSolvedCounts.reduce((a, b) => a + b, 0) / topicSolvedCounts.length;

    // ---- Factor 1: topicGap (0..30) ----
    // Lower avg solved in problem's topics relative to user's overall topic avg → higher score.
    // If user hasn't touched this topic at all (avg=0), max score.
    let topicGap: number;
    if (avgTopicSolved === 0) {
      topicGap = 30;
    } else if (avgTopicSolved < avgSolved) {
      // Weaker than average — boost
      const gap = (avgSolved - avgTopicSolved) / Math.max(1, avgSolved);
      topicGap = Math.round(15 + 15 * gap);
    } else {
      // Stronger than average — still some credit but less
      const surplus = (avgTopicSolved - avgSolved) / Math.max(1, maxSolved);
      topicGap = Math.round(Math.max(0, 15 - 15 * surplus));
    }
    topicGap = clamp(topicGap, 0, 30);

    // ---- Factor 2: difficultyProgress (0..20) ----
    // For the problem's *primary* topic (first tag), what difficulty is expected?
    const primaryTopic = p.topicTags[0] ?? { slug: "algorithms", name: "Algorithms" };
    const topicSolvedCount = solvedByTopic.get(primaryTopic.slug) ?? 0;
    const expected = expectedDifficulty(
      topicSolvedCount,
      user.easySolved,
      user.mediumSolved,
      user.hardSolved
    );
    let difficultyProgress: number;
    if (p.difficulty === expected) {
      difficultyProgress = 20;
    } else if (
      (p.difficulty === "EASY" && expected === "MEDIUM") ||
      (p.difficulty === "MEDIUM" && expected === "HARD")
    ) {
      // One step easier than expected — still valuable
      difficultyProgress = 12;
    } else if (
      (p.difficulty === "MEDIUM" && expected === "EASY") ||
      (p.difficulty === "HARD" && expected === "MEDIUM")
    ) {
      // One step harder — valuable as stretch
      difficultyProgress = 14;
    } else if (p.difficulty === "HARD" && expected === "EASY") {
      // Too much of a stretch
      difficultyProgress = 4;
    } else {
      // EASY when expected HARD
      difficultyProgress = 2;
    }
    difficultyProgress = clamp(difficultyProgress, 0, 20);

    // ---- Factor 3: spacedRepetition (0..15) ----
    // If topic was solved long ago (>14d), boost. If <2d, lower.
    const lastSolve = p.topicTags
      .map((t) => lastSolveByTopic.get(t.slug) ?? 0)
      .reduce((a, b) => Math.max(a, b), 0);
    let spacedRepetition: number;
    if (lastSolve === 0) {
      // Never solved this topic — neutral-high (handled by topicGap mostly)
      spacedRepetition = 12;
    } else {
      const daysAgo = (now - lastSolve) / (1000 * 60 * 60 * 24);
      if (daysAgo < 2) spacedRepetition = 3; // just did it
      else if (daysAgo < 7) spacedRepetition = 6;
      else if (daysAgo < 14) spacedRepetition = 9;
      else if (daysAgo < 30) spacedRepetition = 13;
      else spacedRepetition = 15; // cold — revisit
    }
    spacedRepetition = clamp(spacedRepetition, 0, 15);

    // ---- Factor 4: prerequisite (0..15) ----
    let prerequisite: number;
    const prereqs = PREREQUISITES[primaryTopic.slug];
    if (!prereqs || prereqs.length === 0) {
      // Topic has no declared prereqs — full credit (foundational topic)
      prerequisite = 15;
    } else {
      const metCount = prereqs.filter(
        (slug) => (solvedByTopic.get(slug) ?? 0) >= PREREQ_THRESHOLD
      ).length;
      const ratio = metCount / prereqs.length;
      // If all prereqs met, full credit. If half met, half credit. If none met, 0 (suggest prereqs first).
      // But we still allow 3 baseline so prereq-less topics don't always dominate.
      prerequisite = Math.round(15 * ratio);
    }
    prerequisite = clamp(prerequisite, 0, 15);

    // ---- Factor 5: acceptanceRate (0..10) ----
    // Sigmoid centered at acRate=55, k=0.06 → 25% -> ~0.4, 55% -> 0.5, 90% -> ~0.95
    // Wait, we want to *prefer* mid-range (45-75%), penalize extremes.
    // Use a bell: 1 - |acRate - 55| / 55, scaled.
    const ar = p.acRate ?? 0;
    let acceptanceRate: number;
    if (ar < 25) acceptanceRate = 2;
    else if (ar > 90) acceptanceRate = 3;
    else {
      // Bell peak at 55, decays linearly to 5 at edges
      const dist = Math.abs(ar - 55) / 55; // 0..~0.64
      acceptanceRate = Math.round(10 - 5 * dist);
    }
    acceptanceRate = clamp(acceptanceRate, 0, 10);

    // ---- Factor 6: freshness (0..10) ----
    // Prefer problems we have no record of. We only know if it's in solvedSlugs
    // (already filtered out above) — so everything here is fresh. Give flat 10
    // unless this topic was the primary of a recent solve (mild tiebreaker).
    const lastSolvePrimary = lastSolveByTopic.get(primaryTopic.slug) ?? 0;
    let freshness: number;
    if (lastSolvePrimary === 0) {
      freshness = 10;
    } else {
      const daysAgo = (now - lastSolvePrimary) / (1000 * 60 * 60 * 24);
      freshness = daysAgo < 2 ? 5 : daysAgo < 7 ? 7 : 9;
    }
    freshness = clamp(freshness, 0, 10);

    const { bonus: contextBonus, reasons: contextReasons, estimatedMinutes } =
      computeContextBonus(
        p.difficulty,
        topicGap,
        spacedRepetition,
        prerequisite,
        activeContext
      );

    const score = clamp(
      topicGap +
        difficultyProgress +
        spacedRepetition +
        prerequisite +
        acceptanceRate +
        freshness +
        contextBonus,
      0,
      120
    );

    // Build rationale string
    const rationaleBits: string[] = [];
    if (topicGap >= 20) rationaleBits.push(`topic gap: ${primaryTopic.name} has only ${topicSolvedCount} solved vs your avg ${avgSolved.toFixed(1)}`);
    else if (topicGap >= 10) rationaleBits.push(`moderate gap in ${primaryTopic.name}`);
    if (difficultyProgress >= 18) rationaleBits.push(`matches expected ${expected} difficulty for this topic`);
    if (spacedRepetition >= 13) rationaleBits.push(`topic gone cold — last touched ${lastSolve ? Math.round((now - lastSolve) / 86400000) : 0}d ago`);
    if (prerequisite >= 15 && prereqs?.length) rationaleBits.push(`all prereqs met (${prereqs.join(", ")})`);
    else if (prereqs?.length && prerequisite < 15) rationaleBits.push(`${prereqs.length - Math.round(prerequisite / 15 * prereqs.length)} of ${prereqs.length} prereqs unmet`);
    if (acceptanceRate >= 8) rationaleBits.push(`healthy ac-rate ${ar.toFixed(0)}%`);

    const decisionReasons = [...contextReasons, ...rationaleBits];

    scored.push({
      slug: p.titleSlug,
      title: p.title,
      frontendId: p.frontendId,
      difficulty: p.difficulty as "EASY" | "MEDIUM" | "HARD",
      acRate: p.acRate,
      topicTags: p.topicTags,
      score,
      scoreBreakdown: {
        topicGap,
        difficultyProgress,
        spacedRepetition,
        prerequisite,
        acceptanceRate,
        freshness,
        contextBonus,
      },
      cluster: "fillGap", // placeholder; assigned below
      rationale: decisionReasons.join(" · ") || "general fit",
      decisionReasons,
      estimatedMinutes,
      url: `https://leetcode.com/problems/${p.titleSlug}/`,
    });
  }

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  // ---- Cluster assignment ----
  // stayInLane: topic was solved within last 7 days. Top 3 such problems.
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  const recentTopics = new Set<string>();
  for (const [slug, ts] of lastSolveByTopic.entries()) {
    if (now - ts < SEVEN_DAYS_MS) recentTopics.add(slug);
  }

  const stayInLane: Suggestion[] = [];
  const fillGap: Suggestion[] = [];
  const stretch: Suggestion[] = [];
  const used = new Set<string>();

  // stayInLane: problems whose primary topic is in recentTopics
  for (const s of scored) {
    if (stayInLane.length >= 3) break;
    if (used.has(s.slug)) continue;
    const primarySlug = s.topicTags[0]?.slug;
    if (primarySlug && recentTopics.has(primarySlug)) {
      s.cluster = "stayInLane";
      stayInLane.push(s);
      used.add(s.slug);
    }
  }
  // If not enough recent-topic problems, top up with highest-scoring MEDIUM problems
  if (stayInLane.length < 3) {
    for (const s of scored) {
      if (stayInLane.length >= 3) break;
      if (used.has(s.slug)) continue;
      if (s.difficulty === "MEDIUM") {
        s.cluster = "stayInLane";
        stayInLane.push(s);
        used.add(s.slug);
      }
    }
  }

  // stretch: top HARD problems with high prerequisite score (>=10) and score >=55
  for (const s of scored) {
    if (stretch.length >= 2) break;
    if (used.has(s.slug)) continue;
    if (
      s.difficulty === "HARD" &&
      s.scoreBreakdown.prerequisite >= 10 &&
      s.score >= 55
    ) {
      s.cluster = "stretch";
      stretch.push(s);
      used.add(s.slug);
    }
  }
  // If not enough, top up with top HARD problems ignoring prereq
  if (stretch.length < 2) {
    for (const s of scored) {
      if (stretch.length >= 2) break;
      if (used.has(s.slug)) continue;
      if (s.difficulty === "HARD") {
        s.cluster = "stretch";
        stretch.push(s);
        used.add(s.slug);
      }
    }
  }
  // If still not enough (user hasn't done hards?), allow mediums
  if (stretch.length < 2) {
    for (const s of scored) {
      if (stretch.length >= 2) break;
      if (used.has(s.slug)) continue;
      s.cluster = "stretch";
      stretch.push(s);
      used.add(s.slug);
    }
  }

  // fillGap: next 5 top-scored, not already used
  for (const s of scored) {
    if (fillGap.length >= 5) break;
    if (used.has(s.slug)) continue;
    s.cluster = "fillGap";
    fillGap.push(s);
    used.add(s.slug);
  }

  // If still fewer than 5 fillGap, top up
  if (fillGap.length < 5) {
    for (const s of scored) {
      if (fillGap.length >= 5) break;
      if (used.has(s.slug)) continue;
      s.cluster = "fillGap";
      fillGap.push(s);
      used.add(s.slug);
    }
  }

  return {
    stayInLane,
    fillGap,
    stretch,
    meta: {
      candidateCount: candidates.length,
      solvedCount: solvedSlugs.size,
      totalSolved: user.totalSolved,
      topicsTouched: topicStats.length,
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - t0,
      contextSummary: `Mode: ${activeContext.focusMode} · Budget: ${activeContext.availableMinutes}m · Energy: ${activeContext.energyLevel} · Target: ${activeContext.targetDays}d`,
    },
  };
}

// Helper: parse a Problem row's topicTagsJson string into a TopicTag[].
export function parseProblem(p: any): ParsedProblem {
  let topicTags: TopicTag[] = [];
  try {
    topicTags = JSON.parse(p.topicTagsJson || "[]");
  } catch {
    topicTags = [];
  }
  const { topicTagsJson, ...rest } = p;
  return { ...rest, topicTags } as ParsedProblem;
}
