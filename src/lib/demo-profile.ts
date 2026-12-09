export const DEMO_USERNAME = "demo-candidate";

export const DEMO_PROFILE = {
  username: DEMO_USERNAME,
  syncedAt: new Date().toISOString(),
  stats: {
    total: 52,
    easy: 28,
    medium: 20,
    hard: 4,
  },
  ranking: 184210,
  streak: 6,
  totalActiveDays: 34,
  reputation: 12,
  topicBadges: [
    { slug: "array", tagName: "Array", problemsSolved: 18, level: "INTERMEDIATE" },
    { slug: "hash-table", tagName: "Hash Table", problemsSolved: 12, level: "INTERMEDIATE" },
    { slug: "two-pointers", tagName: "Two Pointers", problemsSolved: 8, level: "FUNDAMENTAL" },
    { slug: "tree", tagName: "Tree", problemsSolved: 6, level: "INTERMEDIATE" },
    { slug: "graph", tagName: "Graph", problemsSolved: 3, level: "INTERMEDIATE" },
    { slug: "dynamic-programming", tagName: "Dynamic Programming", problemsSolved: 2, level: "ADVANCED" },
  ],
  contestRanking: { rating: 1580, globalRanking: 120400, attendedContestsCount: 4 },
  contestHistory: [],
  recent: [
    { title: "Two Sum", titleSlug: "two-sum", timestamp: String(Math.floor(Date.now() / 1000) - 86400) },
    { title: "Valid Parentheses", titleSlug: "valid-parentheses", timestamp: String(Math.floor(Date.now() / 1000) - 172800) },
  ],
  pasted: [1, 20, 121],
};

export function getDemoMastery(dailyTarget = 2) {
  const topics = [
    { slug: "array", name: "Array", level: "INTERMEDIATE", solved: 18, total: 50 },
    { slug: "hash-table", name: "Hash Table", level: "INTERMEDIATE", solved: 12, total: 40 },
    { slug: "two-pointers", name: "Two Pointers", level: "FUNDAMENTAL", solved: 8, total: 25 },
    { slug: "tree", name: "Tree", level: "INTERMEDIATE", solved: 6, total: 35 },
    { slug: "graph", name: "Graph", level: "INTERMEDIATE", solved: 3, total: 30 },
    { slug: "dynamic-programming", name: "Dynamic Programming", level: "ADVANCED", solved: 2, total: 45 },
  ].map((t) => {
    const masteryNeeded = Math.ceil(t.total * 0.7);
    const remaining = Math.max(0, masteryNeeded - t.solved);
    const masteryPct = Math.min(100, Math.round((t.solved / masteryNeeded) * 100));
    const status =
      masteryPct >= 100
        ? "mastered"
        : masteryPct >= 70
        ? "proficient"
        : masteryPct >= 40
        ? "developing"
        : "novice";
    return {
      ...t,
      masteryNeeded,
      remaining,
      daysAtTarget: Math.ceil(remaining / Math.max(1, dailyTarget)),
      masteryPct,
      status,
    };
  });

  const totalSolved = topics.reduce((s, t) => s + t.solved, 0);
  const totalProblems = topics.reduce((s, t) => s + t.total, 0);
  const remaining = topics.reduce((s, t) => s + t.remaining, 0);
  return {
    dailyTarget,
    overall: {
      masteryPct: Math.round((totalSolved / Math.max(1, Math.ceil(totalProblems * 0.7))) * 100),
      totalSolved,
      totalProblems,
      mastered: topics.filter((t) => t.status === "mastered").length,
      proficient: topics.filter((t) => t.status === "proficient").length,
      developing: topics.filter((t) => t.status === "developing").length,
      novice: topics.filter((t) => t.status === "novice").length,
      totalTopics: topics.length,
      remaining,
      daysAtTarget: Math.ceil(remaining / Math.max(1, dailyTarget)),
    },
    topics,
  };
}

export function getDemoCalendar(windowDays = 365) {
  const days: Array<{ date: string; count: number; leetcode: number; pasted: number; recent: number; extension: number }> = [];
  const today = new Date();
  let totalInWindow = 0;
  let activeDays = 0;
  for (let i = Math.min(windowDays, 60) - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400_000);
    const date = d.toISOString().slice(0, 10);
    const count = i % 3 === 0 ? 2 : i % 5 === 0 ? 1 : 0;
    if (count > 0) {
      activeDays++;
      totalInWindow += count;
    }
    days.push({ date, count, leetcode: count, pasted: 0, recent: 0, extension: 0 });
  }
  return {
    days,
    totalInWindow,
    activeDays,
    maxInDay: 2,
    windowDays,
    streak: 6,
    totalActiveDays: activeDays,
    source: "official" as const,
  };
}
