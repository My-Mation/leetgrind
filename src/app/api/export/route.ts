// GET /api/export?username=...
// Returns the user's full solved-marker history as JSON for download.
// Includes problem slugs + frontend IDs + source + solvedAt + topic tags
// (when available from cache).

import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username") ?? "";
  if (!username) return Response.json({ error: "username required" }, { status: 400 });
  const user = await db.userSync.findUnique({
    where: { username },
    include: {
      solvedMarkers: { orderBy: { solvedAt: "asc" } },
      topicStats: true,
    },
  });
  if (!user) return Response.json({ error: "user not found" }, { status: 404 });

  // Cross-reference problem metadata from cache
  const slugs = user.solvedMarkers.map((m) => m.problemSlug).filter((s) => !s.startsWith("_fid_"));
  const problems = await db.problem.findMany({
    where: { titleSlug: { in: slugs } },
    select: { titleSlug: true, frontendId: true, title: true, difficulty: true, topicTagsJson: true, acRate: true },
  });
  const slugToProblem = new Map(problems.map((p) => [p.titleSlug, p]));

  const solved = user.solvedMarkers.map((m) => {
    const p = slugToProblem.get(m.problemSlug);
    let topicTags: { name: string; slug: string }[] = [];
    if (p) {
      try {
        topicTags = JSON.parse(p.topicTagsJson || "[]");
      } catch {}
    }
    return {
      slug: m.problemSlug,
      frontendId: m.problemFrontendId ?? p?.frontendId ?? null,
      title: p?.title ?? null,
      difficulty: p?.difficulty ?? null,
      topicTags,
      acRate: p?.acRate ?? null,
      source: m.source,
      solvedAt: m.solvedAt.toISOString(),
    };
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    username: user.username,
    lastSyncedAt: user.lastSyncedAt?.toISOString() ?? null,
    profile: {
      totalSolved: user.totalSolved,
      easySolved: user.easySolved,
      mediumSolved: user.mediumSolved,
      hardSolved: user.hardSolved,
      ranking: user.ranking,
      reputation: user.reputation,
      streak: user.streak,
      totalActiveDays: user.totalActiveDays,
    },
    // Official Leetcode submission calendar (epoch-sec -> count map)
    submissionCalendar: JSON.parse(user.submissionCalendarJson || "{}") as Record<string, number>,
    topics: user.topicStats.map((t) => ({
      slug: t.topicSlug,
      name: t.topicName,
      solvedCount: t.solvedCount,
      level: t.level,
    })),
    solvedMarkers: solved,
    pastedIds: JSON.parse(user.pastedSolvedJson || "[]") as number[],
    recentSlugs: JSON.parse(user.recentSlugsJson || "[]"),
    markerCount: solved.length,
    sources: {
      recent: solved.filter((s) => s.source === "RECENT").length,
      pasted: solved.filter((s) => s.source === "PASTED" || s.source === "PASTE").length,
      extension: solved.filter((s) => s.source === "EXTENSION").length,
    },
  };

  // Return as a downloadable file
  const filename = `leetgrid-${username}-${new Date().toISOString().slice(0, 10)}.json`;
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-cache",
    },
  });
}
