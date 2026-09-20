// POST /api/ingest
// Accepts:
// {
//   username: string,
//   source?: "EXTENSION" | "PASTED",
//   languageStats?: Array<{ languageName: string, problemsSolved: number }>,
//   problems: Array<number | string | IngestItem>
// }
//
// Ingests solved problems, languages, runtime, memory, solution code, and stats.
// Existing entries are deduped by userSyncId + problemSlug.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { verifySupabaseToken } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface IngestItem {
  frontendId?: number | null;
  slug?: string;
  title?: string;
  difficulty?: string;
  language?: string | null;
  runtime?: string | null;
  memory?: string | null;
  runtimePercentile?: number | null;
  memoryPercentile?: number | null;
  code?: string | null;
  solvedAt?: string | number | Date | null;
  topicTags?: Array<{ name: string; slug: string }>;
}

function getCorsHeaders(req: NextRequest) {
  const origin = req.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    ...(origin ? { "Access-Control-Allow-Credentials": "true" } : {}),
  };
}

export async function OPTIONS(req: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(req) });
}

export async function POST(req: NextRequest) {
  const corsHeaders = getCorsHeaders(req);
  const t0 = Date.now();
  let body: {
    username?: string;
    source?: "EXTENSION" | "PASTED";
    languageStats?: Array<{ languageName: string; problemsSolved: number }>;
    problems?: (number | string | IngestItem)[];
  } = {};

  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400, headers: corsHeaders });
  }

  const { username = "", source = "EXTENSION", languageStats = [], problems = [] } = body;

  // Check optional Supabase authentication token
  const authHeader = req.headers.get("authorization");
  let token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) token = req.cookies.get("sb_access_token")?.value || null;

  let authUser: any = null;
  if (token) {
    authUser = await verifySupabaseToken(token);
  }

  const incomingUser = (username || "").trim();
  if (!incomingUser) {
    return Response.json(
      { error: "missing_username", message: "Database write blocked: LeetCode username is required." },
      { status: 400, headers: corsHeaders }
    );
  }

  // 1. Cross-Verification: Look up registered user by LeetCode username (case-insensitive)
  let user = await db.userSync.findFirst({
    where: {
      username: {
        equals: incomingUser,
        mode: "insensitive",
      },
    },
  });

  // 2. Strict Security Block: If no registered account has linked this LeetCode username, or it's unconfigured (user_...)
  if (!user || user.username.startsWith("user_")) {
    console.warn(
      `[LeetGrid Security] Ingest BLOCKED: No registered account found for LeetCode username "${incomingUser}". Database NOT touched.`
    );
    return Response.json(
      {
        error: "unregistered_username",
        message: `Database write blocked: LeetCode username "${incomingUser}" is not linked to any registered LeetGrid account. Please link "${incomingUser}" in the website settings first.`,
      },
      { status: 403, headers: corsHeaders }
    );
  }

  // 3. Auth Token Matching (if authenticated via token, ensure account ownership)
  if (authUser && user.supabaseId && user.supabaseId !== authUser.id) {
    return Response.json(
      {
        error: "account_mismatch",
        message: `Database write blocked: You are authenticated as a different account than the owner of "${incomingUser}".`,
      },
      { status: 403, headers: corsHeaders }
    );
  }

  // Ensure supabaseId and email are up to date on the verified user if authUser is present
  if (authUser && (!user.supabaseId || (authUser.email && user.email !== authUser.email))) {
    user = await db.userSync.update({
      where: { id: user.id },
      data: {
        supabaseId: authUser.id,
        ...(authUser.email ? { email: authUser.email } : {}),
      },
    });
  }

  if (languageStats.length > 0) {
    await db.userSync.update({
      where: { id: user.id },
      data: { languageStatsJson: JSON.stringify(languageStats) },
    });
  }

  // Normalize inputs
  const normalizedItems: IngestItem[] = problems.map((p) => {
    if (typeof p === "number") {
      return { frontendId: p, slug: undefined };
    }
    if (typeof p === "string") {
      const n = parseInt(p, 10);
      if (!isNaN(n) && /^\d+$/.test(p)) {
        return { frontendId: n, slug: undefined };
      }
      return { frontendId: null, slug: p };
    }
    return {
      frontendId: p.frontendId ?? null,
      slug: p.slug ?? undefined,
      title: p.title,
      difficulty: p.difficulty,
      language: p.language ?? null,
      runtime: p.runtime ?? null,
      memory: p.memory ?? null,
      runtimePercentile: p.runtimePercentile ?? null,
      memoryPercentile: p.memoryPercentile ?? null,
      code: p.code ?? null,
      solvedAt: p.solvedAt ?? null,
      topicTags: p.topicTags,
    };
  });

  const frontendIds = normalizedItems
    .map((p) => p.frontendId)
    .filter((x): x is number => x != null);
  const slugs = normalizedItems
    .map((p) => p.slug)
    .filter((x): x is string => !!x);

  const [byFid, bySlug] = await Promise.all([
    db.problem.findMany({
      where: { frontendId: { in: frontendIds } },
      select: { frontendId: true, titleSlug: true, title: true, difficulty: true },
    }),
    db.problem.findMany({
      where: { titleSlug: { in: slugs } },
      select: { titleSlug: true, frontendId: true, title: true, difficulty: true },
    }),
  ]);

  const fidToSlug = new Map(byFid.map((p) => [p.frontendId, p.titleSlug]));
  const slugToFid = new Map(bySlug.map((p) => [p.titleSlug, p.frontendId]));

  const resolvedMarkers: {
    problemSlug: string;
    problemFrontendId: number | null;
    source: string;
    language: string | null;
    runtime: string | null;
    memory: string | null;
    runtimePercentile: number | null;
    memoryPercentile: number | null;
    code: string | null;
    solvedAt: Date;
  }[] = [];

  for (const item of normalizedItems) {
    let slug = item.slug;
    let fid = item.frontendId ?? null;

    if (!slug && fid != null) {
      slug = fidToSlug.get(fid) ?? `_fid_${fid}`;
    }
    if (slug && fid == null) {
      fid = slugToFid.get(slug) ?? null;
    }
    if (!slug && fid != null) {
      slug = `_fid_${fid}`;
    }
    if (!slug) continue;

    let solvedDate = new Date();
    if (item.solvedAt) {
      const d = new Date(item.solvedAt);
      if (!isNaN(d.getTime())) solvedDate = d;
    }

    // Opportunistically cache problem if missing
    if (item.title && item.difficulty && slug && !slug.startsWith("_fid_")) {
      const existingProb = bySlug.find((p) => p.titleSlug === slug);
      if (!existingProb) {
        db.problem.upsert({
          where: { titleSlug: slug },
          create: {
            id: slug,
            titleSlug: slug,
            title: item.title,
            frontendId: fid || Math.floor(Math.random() * 900000) + 100000,
            difficulty: item.difficulty.toUpperCase(),
            topicTagsJson: JSON.stringify(item.topicTags || []),
          },
          update: {},
        }).catch(() => {});
      }
    }

    resolvedMarkers.push({
      problemSlug: slug,
      problemFrontendId: fid,
      source,
      language: item.language ?? null,
      runtime: item.runtime ?? null,
      memory: item.memory ?? null,
      runtimePercentile: item.runtimePercentile ?? null,
      memoryPercentile: item.memoryPercentile ?? null,
      code: item.code ?? null,
      solvedAt: solvedDate,
    });
  }

  // 1. Efficient Bulk Insert: Fetch existing solved markers for this user in 1 query
  const existingMarkers = await db.solvedMarker.findMany({
    where: { userSyncId: user.id },
    select: { problemSlug: true },
  });
  const existingSlugs = new Set(existingMarkers.map((m) => m.problemSlug));

  // 2. Identify new problems to insert
  const toCreate = resolvedMarkers
    .filter((m) => !existingSlugs.has(m.problemSlug))
    .map((m) => ({
      userSyncId: user.id,
      problemSlug: m.problemSlug,
      problemFrontendId: m.problemFrontendId,
      source: m.source,
      language: m.language,
      runtime: m.runtime,
      memory: m.memory,
      runtimePercentile: m.runtimePercentile,
      memoryPercentile: m.memoryPercentile,
      code: m.code,
      solvedAt: m.solvedAt,
    }));

  let newCreated = 0;
  if (toCreate.length > 0) {
    const res = await db.solvedMarker.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
    newCreated = res.count;
  }

  // 3. For any existing problems that now have rich details (language, runtime, code), update them in parallel
  const toUpdate = resolvedMarkers.filter(
    (m) => existingSlugs.has(m.problemSlug) && (m.language || m.code || m.runtime)
  );
  if (toUpdate.length > 0) {
    await Promise.all(
      toUpdate.slice(0, 25).map((m) =>
        db.solvedMarker.updateMany({
          where: {
            userSyncId: user.id,
            problemSlug: m.problemSlug,
          },
          data: {
            ...(m.language ? { language: m.language } : {}),
            ...(m.runtime ? { runtime: m.runtime } : {}),
            ...(m.memory ? { memory: m.memory } : {}),
            ...(m.runtimePercentile != null ? { runtimePercentile: m.runtimePercentile } : {}),
            ...(m.memoryPercentile != null ? { memoryPercentile: m.memoryPercentile } : {}),
            ...(m.code ? { code: m.code } : {}),
          },
        })
      )
    );
  }

  // 4. Update the user's solved problem indices, difficulty counts & TopicStats
  const existingIds: number[] = JSON.parse(user.pastedSolvedJson || "[]");
  const mergedFids = Array.from(new Set([...existingIds, ...frontendIds])).sort((a, b) => a - b);

  // All solved slugs for this user
  const allUserMarkers = await db.solvedMarker.findMany({
    where: { userSyncId: user.id },
    select: { problemSlug: true, problemFrontendId: true },
  });
  const allSlugs = new Set<string>();
  for (const m of allUserMarkers) {
    if (!m.problemSlug.startsWith("_fid_")) allSlugs.add(m.problemSlug);
  }

  // Lookup matching problems from global Problem table
  const solvedProblems = await db.problem.findMany({
    where: {
      OR: [
        { frontendId: { in: mergedFids } },
        { titleSlug: { in: Array.from(allSlugs) } },
      ],
    },
    select: {
      frontendId: true,
      titleSlug: true,
      difficulty: true,
      topicTagsJson: true,
    },
  });

  const easySolved = solvedProblems.filter((p) => p.difficulty === "EASY").length;
  const mediumSolved = solvedProblems.filter((p) => p.difficulty === "MEDIUM").length;
  const hardSolved = solvedProblems.filter((p) => p.difficulty === "HARD").length;
  const totalSolvedCount = Math.max(user.totalSolved, mergedFids.length, allUserMarkers.length, solvedProblems.length);

  // Compute topic stats from solved problems
  const topicCounts = new Map<string, { count: number; name: string }>();
  for (const p of solvedProblems) {
    try {
      const tags = JSON.parse(p.topicTagsJson || "[]");
      if (Array.isArray(tags)) {
        for (const tag of tags) {
          const slug = tag.slug || tag.tagSlug;
          const name = tag.name || tag.tagName || slug;
          if (slug) {
            const cur = topicCounts.get(slug) || { count: 0, name };
            cur.count += 1;
            topicCounts.set(slug, cur);
          }
        }
      }
    } catch {}
  }

  // Upsert TopicStat rows for this user
  if (topicCounts.size > 0) {
    const existingStats = await db.topicStat.findMany({
      where: { userSyncId: user.id },
    });
    const existingMap = new Map(existingStats.map((s) => [s.topicSlug, s]));

    for (const [slug, { count, name }] of topicCounts.entries()) {
      const existing = existingMap.get(slug);
      const newSolvedCount = Math.max(existing?.solvedCount ?? 0, count);
      if (existing) {
        if (newSolvedCount !== existing.solvedCount) {
          await db.topicStat.update({
            where: { id: existing.id },
            data: { solvedCount: newSolvedCount },
          });
        }
      } else {
        await db.topicStat.create({
          data: {
            userSyncId: user.id,
            topicSlug: slug,
            topicName: name,
            solvedCount: newSolvedCount,
          },
        });
      }
    }
  }

  await db.userSync.update({
    where: { id: user.id },
    data: {
      pastedSolvedJson: JSON.stringify(mergedFids),
      totalSolved: totalSolvedCount,
      easySolved: Math.max(user.easySolved, easySolved),
      mediumSolved: Math.max(user.mediumSolved, mediumSolved),
      hardSolved: Math.max(user.hardSolved, hardSolved),
      lastSyncedAt: new Date(),
    },
  });

  await db.syncLog.create({
    data: {
      userSyncId: user.id,
      username,
      kind: "INGEST",
      status: "OK",
      durationMs: Date.now() - t0,
      detail: `source=${source} newCreated=${newCreated} total=${resolvedMarkers.length}`,
    },
  });

  return Response.json(
    {
      username: user.username,
      source,
      ingested: newCreated,
      requested: problems.length,
      languagesRecorded: resolvedMarkers.filter((m) => !!m.language).length,
    },
    { headers: corsHeaders }
  );
}
