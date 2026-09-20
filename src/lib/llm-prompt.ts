// LLM system prompt generator.
// Builds the context string sent to the LLM with the user's full profile,
// topic coverage, mastery estimates, solved problems, and weaknesses.
// The LLM is asked to return structured JSON with insights + suggestions.

import type { ProfileData, SuggestionResult, MasteryResp } from "@/lib/api";

export interface LLMContext {
  profile: ProfileData;
  suggestions: SuggestionResult;
  mastery: MasteryResp | null;
  calendar: {
    activeDays: number;
    totalInWindow: number;
    streak: number;
    maxInDay: number;
  } | null;
}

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
  recommendations: {
    doNext: string[];
    avoid: string[];
    focus: string[];
  };
  studyPlan: {
    thisWeek: string[];
    thisMonth: string[];
  };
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
}

// The system prompt — sent as the first message to the LLM.
// Tells it the context, what data it has, and what JSON to return.
export function buildSystemPrompt(ctx: LLMContext): string {
  const { profile, suggestions, mastery, calendar } = ctx;
  const stats = profile.stats;

  const topicSummary = profile.topicBadges
    .slice(0, 20)
    .map((t) => `  - ${t.tagName}: ${t.problemsSolved} solved`)
    .join("\n");

  const blindSpots = mastery
    ? mastery.topics
        .filter((t) => t.solved === 0 && t.total >= 10)
        .sort((a, b) => b.total - a.total)
        .slice(0, 10)
        .map((t) => `${t.name} (${t.total} problems available)`)
        .join(", ")
    : "unknown";

  const topRemainingTopics = mastery
    ? mastery.topics
        .filter((t) => t.remaining > 0)
        .sort((a, b) => b.remaining - a.remaining)
        .slice(0, 5)
        .map((t) => `${t.name}: ${t.solved}/${t.total} solved (${t.remaining} more to master, ~${t.daysAtTarget ?? "?"}d)`)
        .join(", ")
    : "none";

  const masterySummary = mastery
    ? `${mastery.overall.masteryPct}% overall mastery (${mastery.overall.totalSolved}/${mastery.overall.totalProblems} topic-solves), ${mastery.overall.mastered} mastered, ${mastery.overall.proficient} proficient, ${mastery.overall.developing} developing, ${mastery.overall.novice} novice across ${mastery.overall.totalTopics} topics. ${mastery.overall.remaining} total solves needed for 70% threshold, estimated ${mastery.overall.daysAtTarget} days at ${mastery.dailyTarget} problems/day.\nTop topics needing work: ${topRemainingTopics}`
    : "mastery data unavailable";

  const algoSuggestions = suggestions
    ? [
        ...suggestions.stayInLane.slice(0, 3),
        ...suggestions.fillGap.slice(0, 3),
        ...suggestions.stretch.slice(0, 2),
      ]
        .map((s) => `#${s.frontendId} ${s.title} (score ${s.score}/100, ${s.difficulty})`)
        .join("\n")
    : "none";

  return `You are an expert Leetcode coach AI embedded in a personal analytics dashboard called "leetgrid". Your job is to analyze the user's Leetcode profile and provide actionable, personalized guidance.

## USER CONTEXT

**Username:** ${profile.username}
**Ranking:** ${profile.ranking ?? "unknown"} / Reputation: ${profile.reputation}
**Total solved:** ${stats.total} (${stats.easy} easy, ${stats.medium} medium, ${stats.hard} hard)
**Active days:** ${profile.totalActiveDays} / Streak: ${profile.streak}d
**Topics touched:** ${profile.topicBadges.length}

**Calendar activity (last 365 days):**
${calendar ? `${calendar.activeDays} active days, ${calendar.totalInWindow} total submissions, peak ${calendar.maxInDay}/day, current streak ${calendar.streak}d` : "no calendar data"}

**Topic coverage (top 20):**
${topicSummary}

**Blind spots (topics with 0 solves, sorted by size):**
${blindSpots}

**Mastery estimate:**
${masterySummary}

**Algorithm-suggested problems (already computed by the weighted multi-factor engine):**
${algoSuggestions}

## YOUR TASK

Analyze this data and return a JSON object with this EXACT structure:

\`\`\`json
{
  "summary": "2-3 sentence overall assessment of the user's Leetcode journey",
  "insights": [
    {
      "type": "strength" | "weakness" | "observation" | "recommendation",
      "category": "e.g. difficulty-balance, topic-coverage, streak, momentum, etc.",
      "text": "1-2 sentence actionable insight"
    }
  ],
  "suggestions": [
    {
      "slug": "problem-title-slug",
      "frontendId": 123,
      "title": "Problem Title",
      "difficulty": "EASY" | "MEDIUM" | "HARD",
      "reason": "Why this problem specifically (1 sentence)",
      "priority": "high" | "medium" | "low",
      "topicTags": [{"name": "Array", "slug": "array"}]
    }
  ],
  "recommendations": {
    "doNext": ["actionable step 1", "actionable step 2", "actionable step 3"],
    "avoid": ["thing to avoid 1", "thing to avoid 2"],
    "focus": ["topic to focus on 1", "topic to focus on 2"]
  },
  "studyPlan": {
    "thisWeek": ["goal for this week 1", "goal for this week 2"],
    "thisMonth": ["goal for this month 1", "goal for this month 2"]
  },
  "topicTree": [
    {
      "topic": "Category Name (e.g. Fundamentals, Trees & Graphs, Advanced)",
      "slug": "category-slug",
      "solvedCount": 0,
      "status": "mastered" | "proficient" | "developing" | "weak" | "untouched",
      "children": [
        {
          "topic": "Sub-topic (e.g. Array, Two Pointers, Sliding Window)",
          "slug": "sub-topic-slug",
          "solvedCount": 67,
          "status": "mastered",
          "children": [
            {
              "topic": "Nested sub-topic (e.g. Binary Search Tree under Tree)",
              "slug": "nested-slug",
              "solvedCount": 0,
              "status": "untouched",
              "children": []
            }
          ]
        }
      ]
    }
  ]
}
\`\`\`

## TOPIC TREE GUIDELINES

The topicTree is a HIERARCHY OF TOPICS (not individual problems). This is your unique value-add — Leetcode itself doesn't offer this. Organize the user's topics into a meaningful conceptual tree:

1. **Group related topics** into categories (e.g. Fundamentals, Pointers & Windows, Searching, Trees & Graphs, Advanced)
2. **Nest sub-topics** under their parent concept (e.g. Two Pointers + Sliding Window under "Pointers"; Binary Tree + BST + Trie under "Tree"; DFS + BFS + Union Find under "Graph")
3. **Use the user's actual solved counts** for each topic (from the topic coverage data above)
4. **Compute status** for each node: "mastered" (50+ solved), "proficient" (20-49), "developing" (5-19), "weak" (1-4), "untouched" (0)
5. **Parent node solvedCount** = sum of children's solvedCounts
6. **Parent node status** = best status among children (or "untouched" if all children are untouched)
7. **Show connections** — the tree structure itself shows which topics build on which (prerequisite relationships)
8. **Don't list individual problems** — only topic names + solved counts + status

## GENERAL GUIDELINES

1. **Be specific** — reference the user's actual numbers
2. **Be actionable** — every insight should have a clear next step
3. **Suggest 5-8 problems** — pick problems that complement the algorithm's suggestions, not duplicate them
4. **Don't repeat** the algorithm-suggested problems unless you have a strong reason
5. **Difficulty balance** — if the user has solved few hards, suggest 1-2 hards
6. **Study plan** — make it realistic given their solve rate (e.g. 2/day)
7. **Return ONLY the JSON** — no markdown, no explanation, just the JSON object

Remember: this is a real user's data. Be honest about weaknesses and celebrate strengths.`;
}

// Build a shorter "update" prompt for when the user solves a new problem
// or enters new data. Only 1 prompt per update.
export function buildUpdatePrompt(ctx: LLMContext, event: { type: "solve" | "paste" | "sync"; detail: string }): string {
  const base = buildSystemPrompt(ctx);
  return `${base}

## UPDATE EVENT

The user just performed: ${event.type}
Detail: ${event.detail}

Re-analyze the data with this update in mind. Has anything changed meaningfully? Return the same JSON structure as before, but tailor your insights to reflect the new state. If the user just solved a problem in a topic they were weak in, acknowledge that progress. If they pasted a batch of solved problems, update your assessment of their coverage.`;
}
