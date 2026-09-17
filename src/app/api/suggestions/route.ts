// GET /api/suggestions?username=...
// Runs the suggestion algorithm and returns the clustered suggestions.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { generateSuggestions, parseProblem } from "@/lib/suggestions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const t0 = Date.now();
  const username = req.nextUrl.searchParams.get("username") ?? "";
  if (!username) {
    return Response.json({ error: "username required" }, { status: 400 });
  }
  const user = await db.userSync.findUnique({
    where: { username },
    include: { topicStats: true, solvedMarkers: true },
  });
  if (!user) {
    return Response.json({ error: "user not synced yet — run sync first" }, { status: 404 });
  }

  // Fetch all free problems with parsed tags
  const problems = await db.problem.findMany({
    where: { isPaidOnly: false },
  });
  const parsed = problems.map(parseProblem);

  // Build lookup maps
  const solvedByTopic = new Map<string, number>();
  for (const ts of user.topicStats) {
    solvedByTopic.set(ts.topicSlug, ts.solvedCount);
  }
  const solvedSlugs = new Set<string>();
  for (const m of user.solvedMarkers) {
    solvedSlugs.add(m.problemSlug);
  }
  // Also include pasted IDs (already in pastedSolvedJson) — but those are
  // frontend IDs, so we need to map them to slugs via cached Problem table.
  const pastedIds: number[] = JSON.parse(user.pastedSolvedJson || "[]");
  if (pastedIds.length > 0) {
    const pastedProblems = await db.problem.findMany({
      where: { frontendId: { in: pastedIds } },
      select: { titleSlug: true },
    });
    for (const p of pastedProblems) solvedSlugs.add(p.titleSlug);
  }

  // lastSolveByTopic from solvedMarkers (per topic)
  const lastSolveByTopic = new Map<string, number>();
  // Build problemSlug -> topicSlug map (only for problems user has solved)
  const solvedSlugList = Array.from(solvedSlugs);
  if (solvedSlugList.length > 0) {
    const solvedProblems = await db.problem.findMany({
      where: { titleSlug: { in: solvedSlugList } },
      select: { titleSlug: true, topicTagsJson: true },
    });
    const slugToTopics = new Map<string, string[]>();
    for (const p of solvedProblems) {
      try {
        const tags = JSON.parse(p.topicTagsJson || "[]") as { slug: string }[];
        slugToTopics.set(p.titleSlug, tags.map((t) => t.slug));
      } catch {}
    }
    // For each marker, update lastSolve for all its topics
    for (const m of user.solvedMarkers) {
      const topics = slugToTopics.get(m.problemSlug) ?? [];
      for (const t of topics) {
        const cur = lastSolveByTopic.get(t) ?? 0;
        if (m.solvedAt.getTime() > cur) lastSolveByTopic.set(t, m.solvedAt.getTime());
      }
    }
  }

  const result = generateSuggestions({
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

  await db.syncLog.create({
    data: {
      userSyncId: user.id,
      username: user.username,
      kind: "SUGGESTIONS",
      status: "OK",
      durationMs: Date.now() - t0,
      detail: `candidates=${result.meta.candidateCount} stayInLane=${result.stayInLane.length} fillGap=${result.fillGap.length} stretch=${result.stretch.length}`,
    },
  });

  return Response.json(result);
}
