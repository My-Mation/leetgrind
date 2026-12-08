// GET /api/suggestions?username=...
// Runs the suggestion algorithm and returns the clustered suggestions.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  generateSuggestions,
  parseProblem,
  type FocusMode,
  type EnergyLevel,
  type UserContext,
} from "@/lib/suggestions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_MODES = new Set<FocusMode>(["interview-sprint", "weakness-repair", "daily-warmup"]);
const VALID_ENERGY = new Set<EnergyLevel>(["low", "medium", "high"]);

function parseContextParams(req: NextRequest): UserContext {
  const sp = req.nextUrl.searchParams;
  const rawMinutes = Number(sp.get("minutes"));
  const rawDays = Number(sp.get("targetDays"));
  const rawMode = sp.get("mode") as FocusMode | null;
  const rawEnergy = sp.get("energy") as EnergyLevel | null;
  return {
    availableMinutes: Number.isFinite(rawMinutes) && rawMinutes > 0 ? Math.min(180, Math.max(10, rawMinutes)) : 45,
    focusMode: rawMode && VALID_MODES.has(rawMode) ? rawMode : "interview-sprint",
    energyLevel: rawEnergy && VALID_ENERGY.has(rawEnergy) ? rawEnergy : "medium",
    targetDays: Number.isFinite(rawDays) && rawDays > 0 ? Math.min(365, Math.max(1, rawDays)) : 14,
  };
}

export async function GET(req: NextRequest) {
  const t0 = Date.now();
  const username = req.nextUrl.searchParams.get("username") ?? "";
  if (!username) {
    return Response.json({ error: "username required" }, { status: 400 });
  }
  const context = parseContextParams(req);

  const user = await db.userSync.findUnique({
    where: { username },
    include: { topicStats: true, solvedMarkers: true },
  });
  if (!user && username !== "demo-candidate") {
    return Response.json({ error: "user not synced yet — run sync first" }, { status: 404 });
  }

  // Fetch all free problems with parsed tags
  const problems = await db.problem.findMany({
    where: { isPaidOnly: false },
  });
  const parsed = problems.map(parseProblem);

  if (!user) {
    // Interactive demo persona backed by real DB problems
    const demoSolvedByTopic = new Map<string, number>([
      ["array", 18],
      ["hash-table", 12],
      ["two-pointers", 8],
      ["dynamic-programming", 2],
      ["graph", 3],
      ["tree", 6],
    ]);
    const demoLastSolve = new Map<string, number>([
      ["array", Date.now() - 2 * 86400_000],
      ["hash-table", Date.now() - 3 * 86400_000],
      ["dynamic-programming", Date.now() - 21 * 86400_000],
      ["graph", Date.now() - 18 * 86400_000],
    ]);
    const demoTopicStats = Array.from(demoSolvedByTopic.entries()).map(([topicSlug, solvedCount]) => ({
      id: topicSlug,
      userSyncId: "demo",
      topicSlug,
      topicName: topicSlug.replace(/-/g, " "),
      category: "INTERMEDIATE",
      solvedCount,
    }));
    const demoResult = generateSuggestions({
      allProblems: parsed,
      topicStats: demoTopicStats as any,
      solvedSlugs: new Set(["two-sum", "valid-parentheses", "best-time-to-buy-and-sell-stock"]),
      solvedByTopic: demoSolvedByTopic,
      lastSolveByTopic: demoLastSolve,
      user: {
        username: "demo-candidate",
        totalSolved: 52,
        easySolved: 28,
        mediumSolved: 20,
        hardSolved: 4,
      },
      context,
    });
    return Response.json(demoResult);
  }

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
    context,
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
