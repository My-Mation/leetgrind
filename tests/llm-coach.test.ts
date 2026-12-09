import { describe, it, expect } from "vitest";
import { buildSystemPrompt, buildUpdatePrompt, type LLMContext } from "@/lib/llm-prompt";
import { generateStubResponse } from "@/lib/llm-stub";
import { DEMO_PROFILE, getDemoMastery, getDemoCalendar } from "@/lib/demo-profile";

function makeContext(): LLMContext {
  return {
    profile: DEMO_PROFILE as any,
    suggestions: {
      stayInLane: [
        {
          slug: "two-sum-ii",
          title: "Two Sum II",
          frontendId: 167,
          difficulty: "MEDIUM",
          acRate: 61,
          topicTags: [{ name: "Two Pointers", slug: "two-pointers" }],
          score: 82,
          scoreBreakdown: {
            topicGap: 20,
            difficultyProgress: 20,
            spacedRepetition: 12,
            prerequisite: 15,
            acceptanceRate: 8,
            freshness: 7,
          },
          cluster: "stayInLane",
          rationale: "Fits 45m budget",
          decisionReasons: ["Fits 45m budget"],
          estimatedMinutes: 30,
          url: "https://leetcode.com/problems/two-sum-ii/",
        },
      ],
      fillGap: [],
      stretch: [],
      meta: {
        candidateCount: 1,
        solvedCount: 52,
        totalSolved: 52,
        topicsTouched: 6,
        generatedAt: new Date().toISOString(),
        durationMs: 2,
        contextSummary: "Mode: interview-sprint · Budget: 45m",
      },
    },
    mastery: getDemoMastery(2) as any,
    calendar: getDemoCalendar(30),
  };
}

describe("buildSystemPrompt & buildUpdatePrompt", () => {
  it("builds system prompt containing user profile stats and topic data", () => {
    const prompt = buildSystemPrompt(makeContext());
    expect(prompt).toContain("demo-candidate");
    expect(prompt).toContain("52");
    expect(prompt).toContain("Array");
  });

  it("builds update prompt reflecting recent solve event", () => {
    const prompt = buildUpdatePrompt(makeContext(), {
      type: "solve",
      detail: "solved #167 Two Sum II",
    });
    expect(prompt).toContain("Two Sum II");
  });
});

describe("generateStubResponse", () => {
  it("generates structured insights, recommendations, study plan, and topic tree", () => {
    const res = generateStubResponse(makeContext());
    expect(res.source).toBe("stub");
    expect(res.summary.length).toBeGreaterThan(10);
    expect(res.insights.length).toBeGreaterThan(0);
    expect(res.studyPlan.thisWeek.length).toBeGreaterThan(0);
    expect(res.topicTree.length).toBeGreaterThan(0);
  });
});
