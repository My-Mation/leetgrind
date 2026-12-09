// GET /api/llm/insights?username=...
// Returns LLM-generated insights, recommendations, and study plan.
// Currently returns a STUB response (generated from the user's real data).
// When an LLM API key is wired (env: LLM_API_KEY + LLM_API_URL), this endpoint
// will call the real LLM with the system prompt from src/lib/llm-prompt.ts.
//
// Response shape: LLMResponse (see src/lib/llm-prompt.ts)

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fetchMatchedUser, fetchRecentSubmissions } from "@/lib/leetcode";
import { generateSuggestions, parseProblem } from "@/lib/suggestions";
import { buildSystemPrompt, type LLMContext } from "@/lib/llm-prompt";
import { generateStubResponse } from "@/lib/llm-stub";
import { DEMO_PROFILE, DEMO_USERNAME, getDemoMastery, getDemoCalendar } from "@/lib/demo-profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const t0 = Date.now();
  const username = req.nextUrl.searchParams.get("username") ?? "";
  if (!username) return Response.json({ error: "username required" }, { status: 400 });

  // Load cached user data
  const user = await db.userSync.findUnique({
    where: { username },
    include: { topicStats: true, solvedMarkers: true },
  });
  if (!user && username === DEMO_USERNAME) {
    const demoProblems = await db.problem.findMany({ where: { isPaidOnly: false } });
    const parsedDemo = demoProblems.map(parseProblem);
    const demoSolvedByTopic = new Map(DEMO_PROFILE.topicBadges.map((t) => [t.slug, t.problemsSolved]));
    const demoSuggestions = generateSuggestions({
      allProblems: parsedDemo,
      topicStats: DEMO_PROFILE.topicBadges.map((t) => ({
        id: t.slug,
        userSyncId: "demo",
        topicSlug: t.slug,
        topicName: t.tagName,
        category: t.level,
        solvedCount: t.problemsSolved,
      })) as any,
      solvedSlugs: new Set(["two-sum", "valid-parentheses"]),
      solvedByTopic: demoSolvedByTopic,
      lastSolveByTopic: new Map([["dynamic-programming", Date.now() - 21 * 86400_000]]),
      user: {
        username: DEMO_USERNAME,
        totalSolved: DEMO_PROFILE.stats.total,
        easySolved: DEMO_PROFILE.stats.easy,
        mediumSolved: DEMO_PROFILE.stats.medium,
        hardSolved: DEMO_PROFILE.stats.hard,
      },
    });
    const demoCtx: LLMContext = {
      profile: DEMO_PROFILE as any,
      suggestions: demoSuggestions,
      mastery: getDemoMastery(2) as any,
      calendar: getDemoCalendar(365),
    };
    return Response.json(generateStubResponse(demoCtx));
  }
  if (!user) return Response.json({ error: "not synced" }, { status: 404 });

  // Build profile context
  const profile = {
    username: user.username,
    syncedAt: user.lastSyncedAt?.toISOString() ?? null,
    stats: {
      total: user.totalSolved,
      easy: user.easySolved,
      medium: user.mediumSolved,
      hard: user.hardSolved,
    },
    ranking: user.ranking,
    streak: user.streak,
    totalActiveDays: user.totalActiveDays,
    reputation: user.reputation,
    topicBadges: user.topicStats.map((t) => ({
      slug: t.topicSlug,
      tagName: t.topicName,
      problemsSolved: t.solvedCount,
      level: (t.level as any) ?? undefined,
    })),
    contestRanking: JSON.parse(user.contestRankingJson || "null"),
    contestHistory: JSON.parse(user.contestHistoryJson || "[]"),
    recent: JSON.parse(user.recentSlugsJson || "[]"),
    pasted: JSON.parse(user.pastedSolvedJson || "[]"),
  };

  // Build suggestions context (run the algorithm)
  const problems = await db.problem.findMany({
    where: { isPaidOnly: false },
    select: {
      id: true,
      frontendId: true,
      title: true,
      titleSlug: true,
      difficulty: true,
      acRate: true,
      isPaidOnly: true,
      topicTagsJson: true,
    },
  });
  const parsed = problems.map(parseProblem);
  const solvedSlugs = new Set<string>();
  for (const m of user.solvedMarkers) solvedSlugs.add(m.problemSlug);
  const pastedIds: number[] = JSON.parse(user.pastedSolvedJson || "[]");
  if (pastedIds.length > 0) {
    const pasted = await db.problem.findMany({
      where: { frontendId: { in: pastedIds } },
      select: { titleSlug: true },
    });
    for (const p of pasted) solvedSlugs.add(p.titleSlug);
  }
  const solvedByTopic = new Map<string, number>();
  for (const ts of user.topicStats) solvedByTopic.set(ts.topicSlug, ts.solvedCount);
  const lastSolveByTopic = new Map<string, number>();
  for (const m of user.solvedMarkers) {
    lastSolveByTopic.set(m.problemSlug, m.solvedAt.getTime());
  }
  const suggestions = generateSuggestions({
    allProblems: parsed,
    topicStats: user.topicStats,
    solvedSlugs,
    solvedByTopic,
    lastSolveByTopic,
    user: {
      username: user.username,
      totalSolved: user.totalSolved,
      easySolved: user.easySolved,
      mediumSolved: user.mediumSolved,
      hardSolved: user.hardSolved,
    },
  });

  // Build mastery context
  const MASTERY_PCT = 0.7;
  const dailyTarget = 2;
  const topics = await db.topic.findMany({ where: { problemCount: { gt: 0 } } });
  const topicsWithMastery = topics.map((t) => {
    const stat = user.topicStats.find((s) => s.topicSlug === t.slug);
    const solved = stat?.solvedCount ?? 0;
    const total = t.problemCount;
    const masteryNeeded = Math.ceil(total * MASTERY_PCT);
    const remaining = Math.max(0, masteryNeeded - solved);
    const daysAtTarget = dailyTarget > 0 ? Math.ceil(remaining / dailyTarget) : null;
    const masteryPct = total > 0 ? (solved / total) * 100 : 0;
    const level: "novice" | "developing" | "proficient" | "mastered" =
      masteryPct >= 70
        ? "mastered"
        : masteryPct >= 50
        ? "proficient"
        : masteryPct >= 30
        ? "developing"
        : "novice";
    return {
      slug: t.slug,
      name: t.name,
      level,
      solved,
      total,
      masteryNeeded,
      remaining,
      daysAtTarget,
      masteryPct: Math.round(masteryPct * 10) / 10,
      leetcodeLevel: stat?.level ?? null,
    };
  });

  const totalProblemsAll = topics.reduce((s, t) => s + t.problemCount, 0);
  const totalSolvedAll = topicsWithMastery.reduce((s, t) => s + Math.min(t.solved, t.total), 0);
  const overallMasteryNeeded = Math.ceil(totalProblemsAll * MASTERY_PCT);
  const overallRemaining = Math.max(0, overallMasteryNeeded - totalSolvedAll);
  const overallDaysAtTarget = Math.ceil(overallRemaining / dailyTarget);
  const overallPct = totalProblemsAll > 0 ? (totalSolvedAll / totalProblemsAll) * 100 : 0;

  const mastered = topicsWithMastery.filter((t) => t.level === "mastered").length;
  const proficient = topicsWithMastery.filter((t) => t.level === "proficient").length;
  const developing = topicsWithMastery.filter((t) => t.level === "developing").length;
  const novice = topicsWithMastery.filter((t) => t.level === "novice").length;

  const mastery = {
    username: user.username,
    dailyTarget,
    masteryThreshold: MASTERY_PCT,
    topics: topicsWithMastery,
    overall: {
      totalProblems: totalProblemsAll,
      totalSolved: totalSolvedAll,
      masteryNeeded: overallMasteryNeeded,
      remaining: overallRemaining,
      daysAtTarget: overallDaysAtTarget,
      masteryPct: Math.round(overallPct * 10) / 10,
      mastered,
      proficient,
      developing,
      novice,
      totalTopics: topicsWithMastery.length,
    },
  };

  // Calendar context (from submissionCalendarJson)
  let calJson: Record<string, number> = {};
  try {
    calJson = JSON.parse(user.submissionCalendarJson || "{}");
  } catch {}
  const calValues = Object.values(calJson);
  const calendar = {
    activeDays: calValues.filter((v) => v > 0).length,
    totalInWindow: calValues.reduce((s, v) => s + v, 0),
    streak: 0,
    maxInDay: Math.max(0, ...calValues),
  };

  const ctx: LLMContext = { profile: profile as any, suggestions, mastery: mastery as any, calendar };

  // Build the system prompt (for when LLM is wired)
  const systemPrompt = buildSystemPrompt(ctx);
  const hasLLM = !!process.env.NVIDIA_API_KEY || (!!process.env.LLM_API_KEY && !!process.env.LLM_API_URL);

  let response = generateStubResponse(ctx);
  let aiReasoning: string | null = null;
  let aiModelUsed = "stub";

  if (hasLLM) {
    try {
      const { createChatCompletion } = await import("@/lib/ai-client");
      const aiResult = await createChatCompletion([
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: "Analyze my LeetCode performance data, weak spots, and topic distribution. Provide actionable recommendations and prioritized next problems. Return JSON with { insights: string[], suggestions: Array<{ slug: string, title: string, reason: string }> }.",
        },
      ], { max_tokens: 1200, temperature: 0.6, reasoning_effort: "low" });

      aiReasoning = aiResult.reasoning ?? null;
      aiModelUsed = aiResult.model;

      if (aiResult.content) {
        try {
          const jsonMatch = aiResult.content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            if (Array.isArray(parsed.insights) && parsed.insights.length > 0) {
              response = {
                ...response,
                insights: parsed.insights.map((text: string, i: number) => ({
                  category: `AI Observation #${i + 1}`,
                  text,
                  type: "observation" as const,
                })),
                source: "llm",
              };
            }
          }
        } catch {
          // If pure text was returned, convert it into an AI insight card
          response = {
            ...response,
            insights: [
              {
                category: "NVIDIA GPT-OSS Analysis",
                text: aiResult.content,
                type: "observation" as const,
              },
              ...response.insights,
            ],
            source: "llm",
          };
        }
      }
    } catch (e: any) {
      console.warn("AI generation failed, falling back to heuristic stub:", e?.message);
    }
  }

  // Log the LLM call
  await db.syncLog.create({
    data: {
      userSyncId: user.id,
      username,
      kind: "LLM_HINT",
      status: "OK",
      durationMs: Date.now() - t0,
      detail: `source=${response.source} model=${aiModelUsed} promptChars=${systemPrompt.length}`,
    },
  }).catch(() => {});

  return Response.json({
    ...response,
    reasoning: aiReasoning,
    _debug: {
      systemPromptLength: systemPrompt.length,
      systemPromptPreview: systemPrompt.slice(0, 500) + "...",
      hasLLMConfigured: hasLLM,
      model: aiModelUsed,
    },
  });
}


