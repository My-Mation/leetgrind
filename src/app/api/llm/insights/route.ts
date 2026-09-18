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
import { buildSystemPrompt, type LLMContext, type TopicTreeNode } from "@/lib/llm-prompt";
import { generateStubResponse } from "@/lib/llm-stub";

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
  const problems = await db.problem.findMany({ where: { isPaidOnly: false } });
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
  const topics = await db.topic.findMany({ where: { problemCount: { gt: 0 } } });
  const masteryTopics = topics.map((t) => {
    const stat = user.topicStats.find((s) => s.topicSlug === t.slug);
    const solved = stat?.solvedCount ?? 0;
    const total = t.problemCount;
    return { slug: t.slug, name: t.name, solved, total, level: stat?.level ?? null };
  });
  const mastery = {
    username: user.username,
    dailyTarget: 2,
    masteryThreshold: 0.7,
    topics: masteryTopics,
    overall: {
      totalProblems: topics.reduce((s, t) => s + t.problemCount, 0),
      totalSolved: masteryTopics.reduce((s, t) => s + Math.min(t.solved, t.total), 0),
      masteryNeeded: Math.ceil(topics.reduce((s, t) => s + t.problemCount, 0) * 0.7),
      remaining: 0,
      daysAtTarget: 0,
      masteryPct: 0,
      mastered: 0,
      proficient: 0,
      developing: 0,
      novice: 0,
      totalTopics: topics.length,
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

  // Check if LLM API key is configured
  const hasLLM = !!process.env.LLM_API_KEY && !!process.env.LLM_API_URL;

  // Build topic tree from solved markers + topic tags
  const topicTree = await buildTopicTree(user.id, user.topicStats);

  let response;
  if (hasLLM) {
    // TODO: call real LLM with systemPrompt
    response = generateStubResponse(ctx);
  } else {
    response = generateStubResponse(ctx);
  }
  // Merge topic tree into response
  response.topicTree = topicTree;

  // Log the LLM call
  await db.syncLog.create({
    data: {
      userSyncId: user.id,
      username,
      kind: "LLM_HINT",
      status: "OK",
      durationMs: Date.now() - t0,
      detail: `source=${response.source} insights=${response.insights.length} suggestions=${response.suggestions.length} promptChars=${systemPrompt.length}`,
    },
  });

  return Response.json({
    ...response,
    // Include the system prompt for debugging (so the user can see what would be sent)
    _debug: {
      systemPromptLength: systemPrompt.length,
      systemPromptPreview: systemPrompt.slice(0, 500) + "...",
      hasLLMConfigured: hasLLM,
    },
  });
}

// Build a topic tree: topics → solved problems within each topic
async function buildTopicTree(
  userSyncId: string,
  topicStats: Array<{ topicSlug: string; topicName: string; solvedCount: number }>
): Promise<TopicTreeNode[]> {
  const { db } = await import("@/lib/db");
  // Get all solved markers for this user
  const markers = await db.solvedMarker.findMany({
    where: { userSyncId },
    select: { problemSlug: true, source: true },
  });
  const slugs = markers.map((m) => m.problemSlug).filter((s) => !s.startsWith("_fid_"));
  if (slugs.length === 0) return [];

  // Fetch problems with their topic tags
  const problems = await db.problem.findMany({
    where: { titleSlug: { in: slugs } },
    select: { titleSlug: true, title: true, topicTagsJson: true },
  });
  const slugToProblem = new Map(problems.map((p) => [p.titleSlug, p]));

  // Group solved problems by topic
  const topicToChildren = new Map<string, { name: string; slug: string; solved: boolean }[]>();
  for (const marker of markers) {
    const p = slugToProblem.get(marker.problemSlug);
    if (!p) continue;
    let tags: { name: string; slug: string }[] = [];
    try {
      tags = JSON.parse(p.topicTagsJson || "[]");
    } catch {}
    for (const tag of tags) {
      const list = topicToChildren.get(tag.slug) ?? [];
      list.push({ name: p.title, slug: p.titleSlug, solved: true });
      topicToChildren.set(tag.slug, list);
    }
  }

  // Build tree nodes from topicStats (sorted by solvedCount desc)
  const tree: TopicTreeNode[] = topicStats
    .filter((t) => t.solvedCount > 0)
    .sort((a, b) => b.solvedCount - a.solvedCount)
    .map((t) => {
      const children = topicToChildren.get(t.topicSlug) ?? [];
      // Dedupe children by slug
      const seen = new Set<string>();
      const unique = children.filter((c) => {
        if (seen.has(c.slug)) return false;
        seen.add(c.slug);
        return true;
      });
      return {
        topic: t.topicName,
        slug: t.topicSlug,
        solvedCount: t.solvedCount,
        children: unique.slice(0, 50), // cap at 50 per topic
      };
    })
    .filter((t) => t.children.length > 0); // only show topics with actual problems

  return tree;
}
