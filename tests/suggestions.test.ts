import { describe, it, expect } from "vitest";
import { generateSuggestions, parseProblem, type AlgoInput } from "@/lib/suggestions";

describe("parseProblem", () => {
  it("parses valid topicTagsJson into topicTags array", () => {
    const raw = {
      id: "1",
      frontendId: "1",
      title: "Two Sum",
      titleSlug: "two-sum",
      difficulty: "Easy",
      acRate: 52.5,
      isPaidOnly: false,
      hasSolution: true,
      hasVideoSolution: false,
      topicTagsJson: JSON.stringify([{ name: "Array", slug: "array" }]),
    };
    const parsed = parseProblem(raw);
    expect(parsed.topicTags).toEqual([{ name: "Array", slug: "array" }]);
  });

  it("handles malformed topicTagsJson gracefully", () => {
    const parsed = parseProblem({ titleSlug: "bad", topicTagsJson: "{not-json" });
    expect(parsed.topicTags).toEqual([]);
  });
});

describe("generateSuggestions", () => {
  const baseProblem = (slug: string, difficulty: "Easy" | "Medium" | "Hard", topicSlug: string) =>
    parseProblem({
      id: slug,
      frontendId: slug,
      title: slug,
      titleSlug: slug,
      difficulty,
      acRate: 50,
      isPaidOnly: false,
      hasSolution: true,
      hasVideoSolution: false,
      topicTagsJson: JSON.stringify([{ name: topicSlug, slug: topicSlug }]),
    });

  it("filters out already solved problems", () => {
    const input: AlgoInput = {
      allProblems: [
        baseProblem("two-sum", "Easy", "array"),
        baseProblem("three-sum", "Medium", "array"),
      ],
      topicStats: [{ topicSlug: "array", topicName: "Array", solvedCount: 1, totalCount: 10 }],
      solvedSlugs: new Set(["two-sum"]),
      solvedByTopic: new Map([["array", 1]]),
      lastSolveByTopic: new Map([["array", Date.now() - 86400_000]]),
      user: { username: "tester", totalSolved: 1, easySolved: 1, mediumSolved: 0, hardSolved: 0 },
    };

    const result = generateSuggestions(input);
    const all = [...result.stayInLane, ...result.fillGap, ...result.stretch];
    expect(result.meta.candidateCount).toBe(1);
    expect(all.length).toBe(1);
  });

  it("returns empty suggestions when no unsolved problems remain", () => {
    const input: AlgoInput = {
      allProblems: [baseProblem("two-sum", "Easy", "array")],
      topicStats: [],
      solvedSlugs: new Set(["two-sum"]),
      solvedByTopic: new Map(),
      lastSolveByTopic: new Map(),
      user: { username: "tester", totalSolved: 1, easySolved: 1, mediumSolved: 0, hardSolved: 0 },
    };

    const result = generateSuggestions(input);
    expect(result.stayInLane).toEqual([]);
    expect(result.fillGap).toEqual([]);
    expect(result.stretch).toEqual([]);
  });
});
