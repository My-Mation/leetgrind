import { describe, it, expect } from "vitest";
import { generateSuggestions, parseProblem, type AlgoInput } from "@/lib/suggestions";

describe("parseProblem", () => {
  it("parses valid topicTagsJson into topicTags array", () => {
    const raw = {
      id: "1",
      frontendId: 1,
      title: "Two Sum",
      titleSlug: "two-sum",
      difficulty: "EASY",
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
  const baseProblem = (
    slug: string,
    frontendId: number,
    difficulty: "EASY" | "MEDIUM" | "HARD",
    topicSlug: string
  ) =>
    parseProblem({
      id: slug,
      frontendId,
      title: slug,
      titleSlug: slug,
      difficulty,
      acRate: 55,
      isPaidOnly: false,
      hasSolution: true,
      hasVideoSolution: false,
      topicTagsJson: JSON.stringify([{ name: topicSlug, slug: topicSlug }]),
    });

  it("filters out already solved and paid-only problems", () => {
    const paid = parseProblem({
      id: "paid-1",
      frontendId: 99,
      title: "Paid Problem",
      titleSlug: "paid-problem",
      difficulty: "MEDIUM",
      acRate: 50,
      isPaidOnly: true,
      hasSolution: false,
      hasVideoSolution: false,
      topicTagsJson: JSON.stringify([{ name: "Array", slug: "array" }]),
    });
    const input: AlgoInput = {
      allProblems: [
        baseProblem("two-sum", 1, "EASY", "array"),
        baseProblem("three-sum", 15, "MEDIUM", "array"),
        paid,
      ],
      topicStats: [{ topicSlug: "array", topicName: "Array", solvedCount: 1, totalCount: 10 } as any],
      solvedSlugs: new Set(["two-sum"]),
      solvedByTopic: new Map([["array", 1]]),
      lastSolveByTopic: new Map([["array", Date.now() - 86400_000]]),
      user: { username: "tester", totalSolved: 1, easySolved: 1, mediumSolved: 0, hardSolved: 0 },
    };

    const result = generateSuggestions(input);
    const all = [...result.stayInLane, ...result.fillGap, ...result.stretch];
    expect(result.meta.candidateCount).toBe(1);
    expect(all.map((s) => s.slug)).toEqual(["three-sum"]);
  });

  it("returns empty clusters when no unsolved problems remain", () => {
    const input: AlgoInput = {
      allProblems: [baseProblem("two-sum", 1, "EASY", "array")],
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

  it("penalizes problems exceeding time budget and low energy, and emits decisionReasons", () => {
    const easy = baseProblem("easy-arr", 10, "EASY", "array");
    const hard = baseProblem("hard-dp", 100, "HARD", "dynamic-programming");
    const input: AlgoInput = {
      allProblems: [easy, hard],
      topicStats: [{ topicSlug: "array", topicName: "Array", solvedCount: 2, totalCount: 10 } as any],
      solvedSlugs: new Set(),
      solvedByTopic: new Map([["array", 2]]),
      lastSolveByTopic: new Map(),
      user: { username: "tester", totalSolved: 2, easySolved: 2, mediumSolved: 0, hardSolved: 0 },
      context: {
        availableMinutes: 15,
        energyLevel: "low",
        focusMode: "daily-warmup",
        targetDays: 30,
      },
    };

    const result = generateSuggestions(input);
    const all = [...result.stayInLane, ...result.fillGap, ...result.stretch];
    const easySug = all.find((s) => s.slug === "easy-arr")!;
    const hardSug = all.find((s) => s.slug === "hard-dp")!;

    expect(easySug.score).toBeGreaterThan(hardSug.score);
    expect(easySug.estimatedMinutes).toBe(15);
    expect(hardSug.estimatedMinutes).toBe(50);
    expect(easySug.decisionReasons.some((r) => r.includes("Fits 15m budget"))).toBe(true);
    expect(hardSug.decisionReasons.some((r) => r.includes("Over 15m budget"))).toBe(true);
    expect(result.meta.contextSummary).toContain("Budget: 15m");
  });

  it("boosts urgent interview-sprint medium problems when prerequisites are met", () => {
    const med = baseProblem("med-two-ptr", 11, "MEDIUM", "two-pointers");
    const input: AlgoInput = {
      allProblems: [med],
      topicStats: [{ topicSlug: "array", topicName: "Array", solvedCount: 5, totalCount: 10 } as any],
      solvedSlugs: new Set(),
      solvedByTopic: new Map([["array", 5], ["two-pointers", 1]]),
      lastSolveByTopic: new Map(),
      user: { username: "tester", totalSolved: 6, easySolved: 5, mediumSolved: 1, hardSolved: 0 },
      context: {
        availableMinutes: 45,
        energyLevel: "medium",
        focusMode: "interview-sprint",
        targetDays: 7,
      },
    };

    const result = generateSuggestions(input);
    const all = [...result.stayInLane, ...result.fillGap, ...result.stretch];
    expect(all[0].decisionReasons.some((r) => r.includes("Urgent sprint (7d left)"))).toBe(true);
  });
});
