// POST /api/ingest
// Body: {
//   username: string,
//   problems: Array<{ frontendId: number } | { slug: string } | { title: string } | number>,
//   source?: "EXTENSION" | "PASTED"
// }
// This is the future-proof endpoint for a browser extension to push the full
// list of solved problems, OR for the user to manually paste a list of IDs.
//
// Existing entries are merged (deduped by userSyncId + problemSlug).
// If a problem isn't found in our cache by frontendId, we still record the
// marker with problemFrontendId set and problemSlug = `_fid_${id}` so we
// don't lose the data when the problem list is later synced.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface IngestItem {
  frontendId?: number;
  slug?: string;
  title?: string;
}

export async function POST(req: NextRequest) {
  const t0 = Date.now();
  let body: {
    username?: string;
    problems?: (number | IngestItem)[];
    source?: "EXTENSION" | "PASTED";
  } = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }
  const username = (body.username ?? "").trim();
  if (!username) {
    return Response.json({ error: "username required" }, { status: 400 });
  }
  const problems = body.problems ?? [];
  const source = body.source === "EXTENSION" ? "EXTENSION" : "PASTED";

  if (!Array.isArray(problems) || problems.length === 0) {
    return Response.json({ error: "problems[] required" }, { status: 400 });
  }

  // Ensure user exists
  let user = await db.userSync.findUnique({ where: { username } });
  if (!user) {
    user = await db.userSync.create({ data: { username } });
  }

  // Normalize input into {frontendId, slug} pairs
  const pairs: { frontendId: number | null; slug: string | null }[] = problems.map(
    (p) => {
      if (typeof p === "number") return { frontendId: p, slug: null };
      if (typeof p === "string") {
        // Could be a stringified number or a slug
        const n = parseInt(p, 10);
        if (!isNaN(n) && /^\d+$/.test(p)) return { frontendId: n, slug: null };
        return { frontendId: null, slug: p };
      }
      return {
        frontendId: p.frontendId ?? null,
        slug: p.slug ?? null,
        title: undefined as any,
      };
    }
  ) as any;

  // Look up slugs/frontendIds in our cache to cross-resolve
  const frontendIds = pairs
    .map((p) => p.frontendId)
    .filter((x): x is number => x != null);
  const slugs = pairs.map((p) => p.slug).filter((x): x is string => x != null);

  const byFid = await db.problem.findMany({
    where: { frontendId: { in: frontendIds } },
    select: { frontendId: true, titleSlug: true },
  });
  const bySlug = await db.problem.findMany({
    where: { titleSlug: { in: slugs } },
    select: { titleSlug: true, frontendId: true },
  });
  const fidToSlug = new Map(byFid.map((p) => [p.frontendId, p.titleSlug]));
  const slugToSlug = new Map(bySlug.map((p) => [p.titleSlug, p.titleSlug]));

  const resolvedMarkers: {
    problemSlug: string;
    problemFrontendId: number | null;
    source: "EXTENSION" | "PASTED";
    solvedAt: Date;
  }[] = [];
  for (const pair of pairs) {
    let slug: string | null = pair.slug;
    let fid: number | null = pair.frontendId;
    if (!slug && fid != null) {
      slug = fidToSlug.get(fid) ?? `_fid_${fid}`;
    }
    if (slug && fid == null) {
      const found = bySlug.find((p) => p.titleSlug === slug);
      if (found?.frontendId) fid = found.frontendId;
    }
    if (!slug && fid != null) slug = `_fid_${fid}`;
    if (!slug) continue;
    resolvedMarkers.push({
      problemSlug: slug,
      problemFrontendId: fid,
      source,
      solvedAt: new Date(),
    });
  }

  // Bulk upsert (dedupe by userSyncId + problemSlug)
  let upserted = 0;
  for (const m of resolvedMarkers) {
    await db.solvedMarker.upsert({
      where: {
        userSyncId_problemSlug: {
          userSyncId: user.id,
          problemSlug: m.problemSlug,
        },
      },
      create: { ...m, userSyncId: user.id },
      update: { solvedAt: m.solvedAt, source: m.source, problemFrontendId: m.problemFrontendId },
    });
    upserted++;
  }

  // If source is PASTED and items are frontendIds, also update pastedSolvedJson
  if (source === "PASTED" && frontendIds.length > 0) {
    const existing: number[] = JSON.parse(user.pastedSolvedJson || "[]");
    const merged = Array.from(new Set([...existing, ...frontendIds])).sort((a, b) => a - b);
    await db.userSync.update({
      where: { id: user.id },
      data: { pastedSolvedJson: JSON.stringify(merged) },
    });
  }

  await db.syncLog.create({
    data: {
      userSyncId: user.id,
      username,
      kind: "INGEST",
      status: "OK",
      durationMs: Date.now() - t0,
      detail: `source=${source} ingested=${upserted} requested=${problems.length}`,
    },
  });

  return Response.json({
    username,
    source,
    ingested: upserted,
    requested: problems.length,
  });
}
