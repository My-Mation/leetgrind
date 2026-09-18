// LLM stub responses — placeholder JSON that mimics what the LLM would return.
// Uses the user's actual data to generate realistic-looking insights and suggestions.
// When an LLM API key is provided, these are replaced with real AI output.

import type { LLMContext, LLMResponse, LLMInsight, LLMSuggestion, TopicTreeNode } from "./llm-prompt";

// Topic hierarchy definition — how topics relate to each other conceptually.
// This is the "knowledge graph" the LLM would build. The stub uses a fixed
// hierarchy and fills in the user's actual solve counts.
const TOPIC_HIERARCHY: Array<{
  topic: string;
  slug: string;
  children?: Array<{ topic: string; slug: string; children?: Array<{ topic: string; slug: string }> }>;
}> = [
  {
    topic: "Fundamentals",
    slug: "fundamentals",
    children: [
      { topic: "Array", slug: "array" },
      { topic: "String", slug: "string" },
      { topic: "Hash Table", slug: "hash-table" },
      { topic: "Math", slug: "math" },
      { topic: "Sorting", slug: "sorting" },
      { topic: "Matrix", slug: "matrix" },
      { topic: "Simulation", slug: "simulation" },
    ],
  },
  {
    topic: "Pointers & Windows",
    slug: "pointers-windows",
    children: [
      { topic: "Two Pointers", slug: "two-pointers" },
      { topic: "Sliding Window", slug: "sliding-window" },
      { topic: "Prefix Sum", slug: "prefix-sum" },
      { topic: "Counting", slug: "counting" },
    ],
  },
  {
    topic: "Searching",
    slug: "searching",
    children: [
      { topic: "Binary Search", slug: "binary-search" },
      {
        topic: "Divide and Conquer",
        slug: "divide-and-conquer",
      },
    ],
  },
  {
    topic: "Trees & Graphs",
    slug: "trees-graphs",
    children: [
      {
        topic: "Tree",
        slug: "tree",
        children: [
          { topic: "Binary Tree", slug: "binary-tree" },
          { topic: "Binary Search Tree", slug: "binary-search-tree" },
          { topic: "Trie", slug: "trie" },
          { topic: "Segment Tree", slug: "segment-tree" },
        ],
      },
      { topic: "Heap (Priority Queue)", slug: "heap-priority-queue" },
      {
        topic: "Graph",
        slug: "graph",
        children: [
          { topic: "Depth-First Search", slug: "depth-first-search" },
          { topic: "Breadth-First Search", slug: "breadth-first-search" },
          { topic: "Union Find", slug: "union-find" },
          { topic: "Topological Sort", slug: "topological-sort" },
          { topic: "Shortest Path", slug: "shortest-path" },
        ],
      },
      {
        topic: "Linked List",
        slug: "linked-list",
      },
    ],
  },
  {
    topic: "Advanced",
    slug: "advanced",
    children: [
      { topic: "Dynamic Programming", slug: "dynamic-programming" },
      { topic: "Backtracking", slug: "backtracking" },
      { topic: "Greedy", slug: "greedy" },
      { topic: "Stack", slug: "stack" },
      { topic: "Monotonic Stack", slug: "monotonic-stack" },
      { topic: "Queue", slug: "queue" },
      { topic: "Bit Manipulation", slug: "bit-manipulation" },
      { topic: "Design", slug: "design" },
      { topic: "Recursion", slug: "recursion" },
      { topic: "Game Theory", slug: "game-theory" },
    ],
  },
];

function computeStatus(solved: number): TopicTreeNode["status"] {
  if (solved >= 50) return "mastered";
  if (solved >= 20) return "proficient";
  if (solved >= 5) return "developing";
  if (solved >= 1) return "weak";
  return "untouched";
}

function buildTopicTree(
  topicBadges: Array<{ slug: string; tagName: string; problemsSolved: number }>
): TopicTreeNode[] {
  const solvedMap = new Map<string, number>();
  for (const t of topicBadges) {
    solvedMap.set(t.slug, t.problemsSolved);
  }

  function buildNode(
    def: { topic: string; slug: string; children?: any[] },
    depth = 0
  ): TopicTreeNode {
    const directSolved = solvedMap.get(def.slug) ?? 0;
    const children = (def.children ?? []).map((c) => buildNode(c, depth + 1));
    const childSum = children.reduce((s, c) => s + c.solvedCount, 0);
    const solvedCount = depth === 0 ? childSum : directSolved;
    // Parent status = best status among children (mastered > proficient > developing > weak > untouched)
    const statusOrder = ["mastered", "proficient", "developing", "weak", "untouched"];
    const status =
      children.length > 0
        ? children.reduce((best, c) =>
            statusOrder.indexOf(c.status) < statusOrder.indexOf(best) ? c.status : best
          , "untouched" as string)
        : computeStatus(solvedCount);

    return {
      topic: def.topic,
      slug: def.slug,
      solvedCount,
      status: status as TopicTreeNode["status"],
      children,
    };
  }

  return TOPIC_HIERARCHY.map((cat) => buildNode(cat));
}

export function generateStubResponse(ctx: LLMContext): LLMResponse {
  const { profile, suggestions, mastery } = ctx;
  const stats = profile.stats;

  const insights: LLMInsight[] = [];
  const suggestionsOut: LLMSuggestion[] = [];

  // --- Generate insights from real data ---

  if (stats.total >= 100) {
    insights.push({
      type: "strength",
      category: "volume",
      text: `You've solved ${stats.total} problems — that's solid momentum. Your ${profile.topicBadges.length} topics touched shows good breadth.`,
    });
  }

  if (stats.hard < 10 && stats.total > 50) {
    insights.push({
      type: "weakness",
      category: "difficulty-balance",
      text: `Only ${stats.hard} hard problems solved out of ${stats.total} total (${((stats.hard / stats.total) * 100).toFixed(1)}%). You're avoiding hards — this will limit your contest performance.`,
    });
  }

  insights.push({
    type: "observation",
    category: "difficulty-distribution",
    text: `Your split is ${stats.easy}E/${stats.medium}M/${stats.hard}H — medium-heavy with easy foundation. Typical for someone past the beginner phase but not yet contest-ready.`,
  });

  const strongestTopic = profile.topicBadges[0];
  if (strongestTopic && strongestTopic.problemsSolved >= 30) {
    insights.push({
      type: "strength",
      category: "topic-depth",
      text: `${strongestTopic.tagName} is your strongest topic with ${strongestTopic.problemsSolved} solves — you've built real depth here.`,
    });
  }

  if (mastery) {
    const blindCount = mastery.topics.filter((t) => t.solved === 0 && t.total >= 20).length;
    if (blindCount > 0) {
      insights.push({
        type: "weakness",
        category: "blind-spots",
        text: `${blindCount} topics with 20+ problems have zero solves. These are significant gaps — consider tackling one this week.`,
      });
    }
  }

  if (profile.ranking && profile.ranking > 1_000_000) {
    insights.push({
      type: "observation",
      category: "ranking",
      text: `Global rank #${profile.ranking.toLocaleString()} — room to climb. Solving consistently + adding hards will improve this fastest.`,
    });
  }

  insights.push({
    type: "recommendation",
    category: "consistency",
    text: profile.streak > 0
      ? `You're on a ${profile.streak}-day streak. Even 1 problem/day maintains it — don't break the chain.`
      : `Your streak is broken. Solve 1 easy problem today to restart momentum.`,
  });

  // --- Generate suggestions ---
  if (suggestions) {
    const candidates = [
      ...suggestions.fillGap.slice(0, 3),
      ...suggestions.stretch.slice(0, 2),
    ];

    for (const s of candidates) {
      if (suggestionsOut.length >= 5) break;
      suggestionsOut.push({
        slug: s.slug,
        frontendId: s.frontendId,
        title: s.title,
        difficulty: s.difficulty,
        reason: generateLLMReason(s),
        priority: s.score >= 80 ? "high" : s.score >= 60 ? "medium" : "low",
        topicTags: s.topicTags,
        url: s.url,
      });
    }
  }

  // --- Recommendations ---
  const doNext: string[] = [];
  if (stats.hard < 10) doNext.push("Solve 1 hard problem this week — start with one in your strongest topic to build confidence");
  doNext.push("Pick 1 blind-spot topic and solve 3 problems in it this week");
  if (profile.streak === 0) doNext.push("Restart your streak today with an easy problem");
  doNext.push("Aim for 2 problems/day to maintain momentum");

  const avoid: string[] = [];
  if (stats.easy > 50 && stats.medium < stats.easy) avoid.push("Don't solve more easy problems — you've got enough of a foundation");
  avoid.push("Avoid jumping to random hards without prerequisites — build the chain");

  const focus: string[] = [];
  if (mastery) {
    const weakest = mastery.topics
      .filter((t) => t.solved < 5 && t.total >= 20)
      .sort((a, b) => b.total - a.total)
      .slice(0, 3)
      .map((t) => t.name);
    focus.push(...weakest);
  }
  if (stats.hard < 10) focus.push("Hard problems");

  // --- Study plan ---
  const thisWeek: string[] = [
    `Solve ${2 * 7} problems (2/day)`,
    `Tackle 1 problem from ${focus[0] ?? "a blind-spot topic"}`,
    "Solve 1 hard problem if you haven't this week",
  ];
  const thisMonth: string[] = [
    `Reach ${stats.total + 50} total solves`,
    `Master 1 new topic (30+ solves in it)`,
    "Participate in 1 weekly contest",
  ];

  // --- Summary ---
  const summary = `You've solved ${stats.total} problems across ${profile.topicBadges.length} topics with strong depth in ${strongestTopic?.tagName ?? "fundamentals"}. Your main gap is hard problems (${stats.hard} solved) and several untouched topics. Focus on adding 1 hard/week and filling blind spots to round out your skills.`;

  // --- Topic tree (hierarchical, from user's actual data) ---
  const topicTree = buildTopicTree(profile.topicBadges);

  return {
    summary,
    insights,
    suggestions: suggestionsOut,
    recommendations: { doNext, avoid, focus },
    studyPlan: { thisWeek, thisMonth },
    topicTree,
    generatedAt: new Date().toISOString(),
    source: "stub",
    _context: {
      totalSolved: stats.total,
      easySolved: stats.easy,
      mediumSolved: stats.medium,
      hardSolved: stats.hard,
      topicsTouched: profile.topicBadges.length,
      syncedAt: profile.syncedAt,
    },
  };
}

function generateLLMReason(s: { score: number; topicTags: { name: string }[]; difficulty: string; rationale: string }): string {
  const primaryTopic = s.topicTags[0]?.name ?? "this topic";
  const diff = s.difficulty.toLowerCase();

  if (s.score >= 80) {
    return `High-value pick: ${primaryTopic} is a gap for you, and this ${diff} problem has a healthy acceptance rate. Solving it will strengthen your ${primaryTopic} foundation.`;
  }
  if (s.difficulty === "HARD") {
    return `Stretch problem: you've built prerequisites for ${primaryTopic}, this hard will test your understanding. Good for contest prep.`;
  }
  return `Fills a coverage gap in ${primaryTopic}. This ${diff} problem is approachable and will boost your topic breadth.`;
}
