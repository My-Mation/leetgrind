// GET /api/sync-logs?username=...&limit=50
// Returns recent sync log entries for a user (kind, status, durationMs, detail, createdAt).
// Used by the SyncLogsPanel in Settings to show activity history.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username") ?? "";
  const limit = Math.min(500, Math.max(10, parseInt(req.nextUrl.searchParams.get("limit") || "100", 10)));
  if (!username) return Response.json({ error: "username required" }, { status: 400 });

  // Get logs by username (covers both user-bound and unbound _system_ entries filtered by username match)
  const logs = await db.syncLog.findMany({
    where: { username: { equals: username } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  // Aggregate stats
  const stats = {
    total: logs.length,
    ok: logs.filter((l) => l.status === "OK").length,
    error: logs.filter((l) => l.status === "ERROR").length,
    byKind: logs.reduce((acc, l) => {
      acc[l.kind] = (acc[l.kind] ?? 0) + 1;
      return acc;
    }, {} as Record<string, number>),
    avgDurationMs:
      logs.length > 0
        ? Math.round(logs.reduce((s, l) => s + l.durationMs, 0) / logs.length)
        : 0,
    lastError: logs.find((l) => l.status === "ERROR") ?? null,
  };

  return Response.json({
    username,
    logs: logs.map((l) => ({
      id: l.id,
      kind: l.kind,
      status: l.status,
      durationMs: l.durationMs,
      detail: l.detail,
      createdAt: l.createdAt.toISOString(),
    })),
    stats,
  });
}

// DELETE /api/sync-logs?username=...
// Wipes all sync log entries for a user. Useful for clearing historical
// errors from when the schema was being figured out.
export async function DELETE(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username") ?? "";
  if (!username) return Response.json({ error: "username required" }, { status: 400 });
  const result = await db.syncLog.deleteMany({ where: { username } });
  return Response.json({ ok: true, deleted: result.count });
}
