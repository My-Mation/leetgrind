// GET /api/solved-history?username=...&page=1&pageSize=50&source=...&language=...
// Returns paginated list of all SolvedMarkers for a user with problem metadata,
// languages, runtime, memory, code, and language distribution.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { verifySupabaseToken } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  let username = req.nextUrl.searchParams.get("username") ?? "";
  const source = req.nextUrl.searchParams.get("source") ?? "";
  const language = req.nextUrl.searchParams.get("language") ?? "";
  const page = Math.max(1, parseInt(req.nextUrl.searchParams.get("page") || "1", 10));
  const pageSize = Math.min(200, Math.max(10, parseInt(req.nextUrl.searchParams.get("pageSize") || "50", 10)));

  // Check auth token
  const authHeader = req.headers.get("authorization");
  let token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) token = req.cookies.get("sb_access_token")?.value || null;

  let user: any = null;
  if (token) {
    const authUser = await verifySupabaseToken(token);
    if (authUser) {
      user = await db.userSync.findFirst({
        where: {
          OR: [
            { supabaseId: authUser.id },
            ...(authUser.email ? [{ email: authUser.email }] : []),
          ],
        },
      });
      if (user && !username) username = user.username;
    }
  }

  if (!user && username) {
    user = await db.userSync.findUnique({ where: { username } });
  }

  if (!user) return Response.json({ error: "not synced or unauthorized" }, { status: 404 });

  const where: any = { userSyncId: user.id };
  if (source && ["RECENT", "PASTED", "PASTE", "EXTENSION"].includes(source)) {
    if (source === "PASTED" || source === "PASTE") {
      where.OR = [{ source: "PASTED" }, { source: "PASTE" }];
    } else {
      where.source = source;
    }
  }

  if (language) {
    where.language = language;
  }

  const [total, markers, allUserMarkers] = await Promise.all([
    db.solvedMarker.count({ where }),
    db.solvedMarker.findMany({
      where,
      orderBy: { solvedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.solvedMarker.findMany({
      where: { userSyncId: user.id },
      select: { language: true, source: true },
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
      language: m.language ?? null,
      runtime: m.runtime ?? null,
      memory: m.memory ?? null,
      runtimePercentile: m.runtimePercentile ?? null,
      memoryPercentile: m.memoryPercentile ?? null,
      code: m.code ?? null,
      topicTags,
      acRate: p?.acRate ?? null,
      source: m.source === "PASTE" ? "PASTED" : (m.source as "RECENT" | "PASTED" | "EXTENSION"),
      solvedAt: m.solvedAt.toISOString(),
      url: `https://leetcode.com/problems/${m.problemSlug}/`,
    };
  });

  // Source breakdown
  const bySource = {
    RECENT: allUserMarkers.filter((m) => m.source === "RECENT").length,
    PASTED: allUserMarkers.filter((m) => m.source === "PASTED" || m.source === "PASTE").length,
    EXTENSION: allUserMarkers.filter((m) => m.source === "EXTENSION").length,
  };

  // Language breakdown
  const byLanguage: Record<string, number> = {};
  for (const m of allUserMarkers) {
    if (m.language) {
      byLanguage[m.language] = (byLanguage[m.language] || 0) + 1;
    }
  }

  let officialLanguageStats: Array<{ languageName: string; problemsSolved: number }> = [];
  try {
    officialLanguageStats = JSON.parse(user.languageStatsJson || "[]");
  } catch {}

  return Response.json({
    username,
    items,
    total,
    page,
    pageSize,
    pageCount: Math.ceil(total / pageSize),
    bySource,
    byLanguage,
    officialLanguageStats,
  });
}
