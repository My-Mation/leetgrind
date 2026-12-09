// GET /api/goals?username=...
// POST /api/goals  body: { username, kind, target, scope?, label?, deadline? }
//    Valid kinds: TOTAL_SOLVED | EASY_COUNT | MEDIUM_COUNT | HARD_COUNT | TOPIC_COUNT | TOPICS_TOUCHED
//
// Goals are per-user, deduped by (userSyncId, kind, scope).
// Progress is computed live from the user's current stats (no need to update
// the goal row itself).

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { DEMO_USERNAME } from "@/lib/demo-profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_KINDS = [
  "TOTAL_SOLVED",
  "EASY_COUNT",
  "MEDIUM_COUNT",
  "HARD_COUNT",
  "TOPIC_COUNT",
  "TOPICS_TOUCHED",
] as const;
type GoalKind = (typeof VALID_KINDS)[number];

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username") ?? "";
  if (!username) return Response.json({ error: "username required" }, { status: 400 });
  const user = await db.userSync.findUnique({
    where: { username },
    include: { topicStats: true, goals: true },
  });
  if (!user && username === DEMO_USERNAME) {
    return Response.json({ goals: [] });
  }
  if (!user) return Response.json({ error: "not synced" }, { status: 404 });

  // Compute current progress for each goal
  const topicsTouched = user.topicStats.length;

  const goalsWithProgress = user.goals.map((g) => {
    let current = 0;
    switch (g.kind as GoalKind) {
      case "TOTAL_SOLVED": current = user.totalSolved; break;
      case "EASY_COUNT": current = user.easySolved; break;
      case "MEDIUM_COUNT": current = user.mediumSolved; break;
      case "HARD_COUNT": current = user.hardSolved; break;
      case "TOPICS_TOUCHED": current = topicsTouched; break;
      case "TOPIC_COUNT":
        if (g.scope) {
          const ts = user.topicStats.find((t) => t.topicSlug === g.scope);
          current = ts?.solvedCount ?? 0;
        }
        break;
    }
    const pct = g.target > 0 ? Math.min(100, (current / g.target) * 100) : 0;
    const completed = current >= g.target;
    // Auto-mark completedAt if just hit
    if (completed && !g.completedAt) {
      // (We could persist this here, but to keep GET idempotent we don't.)
    }
    return {
      id: g.id,
      kind: g.kind,
      target: g.target,
      scope: g.scope,
      label: g.label,
      deadline: g.deadline,
      completedAt: g.completedAt,
      createdAt: g.createdAt,
      current,
      pct: Math.round(pct * 10) / 10,
      completed,
      remaining: Math.max(0, g.target - current),
    };
  });

  return Response.json({
    username,
    goals: goalsWithProgress,
    availableKinds: VALID_KINDS,
  });
}

export async function POST(req: NextRequest) {
  const t0 = Date.now();
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }
  const username = (body.username ?? "").trim();
  const kind = body.kind as GoalKind;
  const target = parseInt(body.target, 10);
  const scope = (body.scope ?? "").trim() || "";
  const label = body.label?.trim() || null;
  const deadline = body.deadline ? new Date(body.deadline) : null;
  if (!username) return Response.json({ error: "username required" }, { status: 400 });
  if (!VALID_KINDS.includes(kind)) return Response.json({ error: "invalid kind" }, { status: 400 });
  if (isNaN(target) || target <= 0) return Response.json({ error: "target must be > 0" }, { status: 400 });
  if (kind === "TOPIC_COUNT" && !scope) return Response.json({ error: "scope required for TOPIC_COUNT" }, { status: 400 });

  let user = await db.userSync.findUnique({ where: { username } });
  if (!user) user = await db.userSync.create({ data: { username } });

  try {
    const goal = await db.goal.upsert({
      where: { userSyncId_kind_scope: { userSyncId: user.id, kind, scope } },
      create: {
        userSyncId: user.id,
        kind,
        target,
        scope,
        label,
        deadline,
      },
      update: {
        target,
        label,
        deadline,
        // don't reset completedAt if already set
      },
    });
    await db.syncLog.create({
      data: {
        userSyncId: user.id,
        username,
        kind: "INGEST",
        status: "OK",
        durationMs: Date.now() - t0,
        detail: `goal=${kind} target=${target} scope=${scope ?? ""}`,
      },
    });
    return Response.json({ ok: true, goal });
  } catch (e: any) {
    // Unique constraint violation? Return existing
    if (e?.code === "P2002") {
      return Response.json({ error: "Goal with same kind+scope already exists — use PUT or DELETE first" }, { status: 409 });
    }
    throw e;
  }
}

export async function DELETE(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const username = sp.get("username") ?? "";
  const id = sp.get("id") ?? "";
  if (!username || !id) return Response.json({ error: "username and id required" }, { status: 400 });
  const user = await db.userSync.findUnique({ where: { username } });
  if (!user) return Response.json({ error: "user not found" }, { status: 404 });
  await db.goal.deleteMany({ where: { id, userSyncId: user.id } });
  return Response.json({ ok: true });
}
