// POST /api/llm/update
// Triggered when the user solves a new problem or enters new data.
// Sends 1 prompt to the LLM to update the website's insights + suggestions.
// Body: { username: string, event: { type: "solve" | "paste" | "sync", detail: string } }
//
// Currently returns a stub response. When LLM_API_KEY is set, it will call
// the real LLM with the update prompt from src/lib/llm-prompt.ts.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { generateSuggestions, parseProblem } from "@/lib/suggestions";
import { buildUpdatePrompt, type LLMContext } from "@/lib/llm-prompt";
import { generateStubResponse } from "@/lib/llm-stub";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const t0 = Date.now();
  let body: { username?: string; event?: { type: string; detail: string } } = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }
  const username = (body.username ?? "").trim();
  const event = body.event;
  if (!username) return Response.json({ error: "username required" }, { status: 400 });
  if (!event || !event.type) return Response.json({ error: "event required" }, { status: 400 });

  const user = await db.userSync.findUnique({
    where: { username },
    include: { topicStats: true, solvedMarkers: true },
  });
  if (!user) return Response.json({ error: "not synced" }, { status: 404 });

  // Build context (same as /api/llm/insights)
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

  const ctx: LLMContext = { profile: profile as any, suggestions, mastery: null, calendar: null };

  // Build the update prompt
  const updatePrompt = buildUpdatePrompt(ctx, event as any);

  const hasLLM = !!process.env.NVIDIA_API_KEY || (!!process.env.LLM_API_KEY && !!process.env.LLM_API_URL);
  let response = generateStubResponse(ctx);
  if (hasLLM && updatePrompt) {
    try {
      const { createChatCompletion } = await import("@/lib/ai-client");
      const completion = await createChatCompletion([
        { role: "system", content: "You are a concise DSA interview prep coach. Summarize next action in JSON matching the coaching schema." },
        { role: "user", content: updatePrompt },
      ], { max_tokens: 800, temperature: 0.4 });
      const parsed = JSON.parse(completion.content);
      if (parsed && typeof parsed === "object") {
        response = { ...response, ...parsed, source: "llm" };
      }
    } catch {
      // Fall back to deterministic coach summary if upstream LLM returns non-JSON or times out
    }
  }

  await db.syncLog.create({
    data: {
      userSyncId: user.id,
      username,
      kind: "LLM_HINT",
      status: "OK",
      durationMs: Date.now() - t0,
      detail: `update event=${event.type} source=${response.source} promptChars=${updatePrompt.length}`,
    },
  });

  return Response.json({
    ...response,
    event: event.type,
    _debug: {
      updatePromptLength: updatePrompt.length,
      hasLLMConfigured: hasLLM,
    },
  });
}
