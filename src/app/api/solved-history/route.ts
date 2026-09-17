// GET /api/solved-history?username=...&page=1&pageSize=50&source=...
// Returns paginated list of all SolvedMarkers for a user with problem metadata.
// Filter by source: RECENT | PASTED | EXTENSION.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username") ?? "";
  const source = req.nextUrl.searchParams.get("source") ?? "";
  const page = Math.max(1, parseInt(req.nextUrl.searchParams.get("page") || "1", 10));
  const pageSize = Math.min(200, Math.max(10, parseInt(req.nextUrl.searchParams.get("pageSize") || "50", 10)));

  if (!username) return Response.json({ error: "username required" }, { status: 400 });

  const user = await db.userSync.findUnique({ where: { username } });
  if (!user) return Response.json({ error: "not synced" }, { status: 404 });

  const where: any = { userSyncId: user.id };
  if (source && ["RECENT", "PASTED", "PASTE", "EXTENSION"].includes(source)) {
    // Normalize PASTE → PASTED, and OR with both for backward-compat
    if (source === "PASTED" || source === "PASTE") {
      where.OR = [{ source: "PASTED" }, { source: "PASTE" }];
    } else {
      where.source = source;
    }
  }

  const [total, markers] = await Promise.all([
    db.solvedMarker.count({ where }),
    db.solvedMarker.findMany({
      where,
      orderBy: { solvedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  // Cross-reference problem metadata
  const slugs = markers.map((m) => m.problemSlug).filter((s) => !s.startsWith("_fid_"));
  const problems = await db.problem.findMany({
    where: { titleSlug: { in: slugs } },
    select: { titleSlug: true, frontendId: true, title: true, difficulty: true, topicTagsJson: true, acRate: true },
  });
  const slugToProblem = new Map(problems.map((p) => [p.titleSlug, p]));

  const items = markers.map((m) => {
    const p = slugToProblem.get(m.problemSlug);
    let topicTags: { name: string; slug: string }[] = [];
    if (p) {
      try {
        topicTags = JSON.parse(p.topicTagsJson || "[]");
      } catch {}
    }
    return {
      id: m.id,
      slug: m.problemSlug,
      frontendId: m.problemFrontendId ?? p?.frontendId ?? null,
      title: p?.title ?? null,
      difficulty: p?.difficulty ?? null,
      topicTags,
      acRate: p?.acRate ?? null,
      // Normalize PASTE → PASTED for consistent display
      source: m.source === "PASTE" ? "PASTED" : (m.source as "RECENT" | "PASTED" | "EXTENSION"),
      solvedAt: m.solvedAt.toISOString(),
      url: `https://leetcode.com/problems/${m.problemSlug}/`,
    };
  });

  // Source breakdown (normalize PASTE → PASTED for backward compat)
  const bySource = {
    RECENT: await db.solvedMarker.count({ where: { userSyncId: user.id, source: "RECENT" } }),
    PASTED: await db.solvedMarker.count({ where: { userSyncId: user.id, OR: [{ source: "PASTED" }, { source: "PASTE" }] } }),
    EXTENSION: await db.solvedMarker.count({ where: { userSyncId: user.id, source: "EXTENSION" } }),
  };

  return Response.json({
    username,
    items,
    total,
    page,
    pageSize,
    pageCount: Math.ceil(total / pageSize),
    bySource,
  });
}
