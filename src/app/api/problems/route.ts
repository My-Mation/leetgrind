// GET /api/problems
// Query params:
//   q         string   search by title
//   topic     string   filter by topic slug
//   difficulty string  EASY | MEDIUM | HARD
//   solved    string   "true" | "false" | "any"  (only respected if username set)
//   username  string   needed for solved filter
//   page      number   1-based, default 1
//   pageSize  number   default 50, max 200
//
// Returns { items, total, page, pageSize }

import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const q = sp.get("q")?.trim().toLowerCase() || "";
  const topic = sp.get("topic") || "";
  const difficulty = (sp.get("difficulty") || "").toUpperCase();
  const solvedFilter = sp.get("solved") || "any";
  const username = sp.get("username") || "";
  const page = Math.max(1, parseInt(sp.get("page") || "1", 10));
  const pageSize = Math.min(200, Math.max(10, parseInt(sp.get("pageSize") || "50", 10)));

  // Build where clause
  const where: any = { isPaidOnly: false };
  if (q) where.title = { contains: q };
  if (difficulty && ["EASY", "MEDIUM", "HARD"].includes(difficulty)) {
    where.difficulty = difficulty;
  }
  if (topic) {
    where.topicTagsJson = { contains: `"slug":"${topic}"` };
  }

  // Always build solvedSlugs when username is set (so the solved checkmark
  // shows on every problem row, not just when a solved filter is applied).
  let solvedSlugs: Set<string> | null = null;
  if (username) {
    const user = await db.userSync.findUnique({
      where: { username },
      include: { solvedMarkers: { select: { problemSlug: true } } },
    });
    if (user) {
      solvedSlugs = new Set(user.solvedMarkers.map((m) => m.problemSlug));
      const pastedIds: number[] = JSON.parse(user.pastedSolvedJson || "[]");
      if (pastedIds.length > 0) {
        const pasted = await db.problem.findMany({
          where: { frontendId: { in: pastedIds } },
          select: { titleSlug: true },
        });
        for (const p of pasted) solvedSlugs.add(p.titleSlug);
      }
    }
  }

  // Apply solved filter at the DB level using titleSlug IN/NOTIN solvedSlugs
  if (solvedSlugs && solvedSlugs.size > 0) {
    const slugArr = Array.from(solvedSlugs);
    if (solvedFilter === "true") {
      where.titleSlug = { in: slugArr };
    } else if (solvedFilter === "false") {
      where.titleSlug = { notIn: slugArr };
    }
  } else if (solvedFilter === "true") {
    // user has 0 solved — return empty
    return Response.json({
      items: [],
      total: 0,
      page,
      pageSize,
      pageCount: 0,
    });
  }

  const [total, items] = await Promise.all([
    db.problem.count({ where }),
    db.problem.findMany({
      where,
      orderBy: { frontendId: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const parsed = items.map((p) => {
    let topicTags: { name: string; slug: string }[] = [];
    try {
      topicTags = JSON.parse(p.topicTagsJson || "[]");
    } catch {}
    return {
      slug: p.titleSlug,
      title: p.title,
      frontendId: p.frontendId,
      difficulty: p.difficulty,
      acRate: p.acRate,
      hasSolution: p.hasSolution,
      hasVideoSolution: p.hasVideoSolution,
      topicTags,
      solved: solvedSlugs ? solvedSlugs.has(p.titleSlug) : null,
      url: `https://leetcode.com/problems/${p.titleSlug}/`,
    };
  });

  return Response.json({
    items: parsed,
    total,
    page,
    pageSize,
    pageCount: Math.ceil(total / pageSize),
  });
}
