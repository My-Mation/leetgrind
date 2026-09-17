// DELETE /api/reset?username=...
// Wipes all data for a user: UserSync + TopicStat + SolvedMarker + Goal.
// SyncLog entries are preserved for audit (so you can see "reset" was done).
// Returns confirmation + the deleted counts.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username") ?? "";
  if (!username) return Response.json({ error: "username required" }, { status: 400 });

  const user = await db.userSync.findUnique({ where: { username } });
  if (!user) return Response.json({ ok: true, deleted: null, message: "no user to delete" });

  const t0 = Date.now();
  // Cascade relations will handle TopicStat, SolvedMarker, Goal
  await db.userSync.delete({ where: { id: user.id } });
  // Log the reset action
  await db.syncLog.create({
    data: {
      username,
      kind: "RESET",
      status: "OK",
      durationMs: Date.now() - t0,
      detail: "user-initiated data wipe",
    },
  });
  return Response.json({
    ok: true,
    deleted: {
      username: user.username,
      totalSolved: user.totalSolved,
      pastedIds: JSON.parse(user.pastedSolvedJson || "[]").length,
    },
  });
}
