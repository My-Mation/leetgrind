// LLM stub responses — placeholder JSON that mimics what the LLM would return.
// Uses the user's actual data to generate realistic-looking insights and suggestions.
// When an LLM API key is provided, these are replaced with real AI output.

import type { LLMContext, LLMResponse, LLMInsight, LLMSuggestion, TopicTreeNode } from "./llm-prompt";

export function generateStubResponse(ctx: LLMContext): LLMResponse {
  const { profile, suggestions, mastery } = ctx;
  const stats = profile.stats;

  const insights: LLMInsight[] = [];
  const suggestionsOut: LLMSuggestion[] = [];

  // --- Generate insights from real data ---

  // Strength: high solve count
  if (stats.total >= 100) {
    insights.push({
      type: "strength",
      category: "volume",
      text: `You've solved ${stats.total} problems — that's solid momentum. Your ${profile.topicBadges.length} topics touched shows good breadth.`,
    });
  }

  // Weakness: hard problem deficit
  if (stats.hard < 10 && stats.total > 50) {
    insights.push({
      type: "weakness",
      category: "difficulty-balance",
      text: `Only ${stats.hard} hard problems solved out of ${stats.total} total (${((stats.hard / stats.total) * 100).toFixed(1)}%). You're avoiding hards — this will limit your contest performance.`,
    });
  }

  // Observation: difficulty distribution
  insights.push({
    type: "observation",
    category: "difficulty-distribution",
    text: `Your split is ${stats.easy}E/${stats.medium}M/${stats.hard}H — medium-heavy with easy foundation. Typical for someone past the beginner phase but not yet contest-ready.`,
  });

  // Strength: topic depth
  const strongestTopic = profile.topicBadges[0];
  if (strongestTopic && strongestTopic.problemsSolved >= 30) {
    insights.push({
      type: "strength",
      category: "topic-depth",
      text: `${strongestTopic.tagName} is your strongest topic with ${strongestTopic.problemsSolved} solves — you've built real depth here.`,
    });
  }

  // Weakness: blind spots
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

  // Observation: ranking
  if (profile.ranking && profile.ranking > 1_000_000) {
    insights.push({
      type: "observation",
      category: "ranking",
      text: `Global rank #${profile.ranking.toLocaleString()} — room to climb. Solving consistently + adding hards will improve this fastest.`,
    });
  }

  // Recommendation: streak
  insights.push({
    type: "recommendation",
    category: "consistency",
    text: profile.streak > 0
      ? `You're on a ${profile.streak}-day streak. Even 1 problem/day maintains it — don't break the chain.`
      : `Your streak is broken. Solve 1 easy problem today to restart momentum.`,
  });

  // --- Generate suggestions from algorithm data ---
  // Pick problems NOT in the algorithm's top suggestions (to complement)
  if (suggestions) {
    const algoSlugs = new Set<string>([
      ...suggestions.stayInLane.map((s) => s.slug),
      ...suggestions.fillGap.map((s) => s.slug),
      ...suggestions.stretch.map((s) => s.slug),
    ]);

    // Use fillGap + stretch problems as a base but with LLM-style reasons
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
        reason: generateLLMReason(s, profile),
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

  return {
    summary,
    insights,
    suggestions: suggestionsOut,
    recommendations: { doNext, avoid, focus },
    studyPlan: { thisWeek, thisMonth },
    topicTree: [],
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

function generateLLMReason(s: { score: number; topicTags: { name: string }[]; difficulty: string; rationale: string }, profile: { stats: { easy: number; medium: number; hard: number } }): string {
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
