// GET /api/calendar?username=...&days=365
// Returns per-day solve counts derived from SolvedMarkers (RECENT + PASTED +
// EXTENSION sources). Used by the calendar heatmap (GitHub-style).
//
// Returns: { days: [{ date: 'YYYY-MM-DD', count: number, recent: number, pasted: number, extension: number }] }

import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username") ?? "";
  const days = Math.min(1095, Math.max(30, parseInt(req.nextUrl.searchParams.get("days") || "365", 10)));
  if (!username) return Response.json({ error: "username required" }, { status: 400 });

  const user = await db.userSync.findUnique({
    where: { username },
    include: { solvedMarkers: { select: { solvedAt: true, source: true } } },
  });
  if (!user) return Response.json({ error: "not synced" }, { status: 404 });

  // Build a map of date -> counts by source
  const byDate = new Map<string, { count: number; recent: number; pasted: number; extension: number }>();

  // Initialize the last `days` days with zeros
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startMs = today.getTime() - (days - 1) * 86400_000;
  for (let i = 0; i < days; i++) {
    const d = new Date(startMs + i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    byDate.set(key, { count: 0, recent: 0, pasted: 0, extension: 0 });
  }

  // Tally markers that fall in range
  for (const m of user.solvedMarkers) {
    const d = new Date(m.solvedAt);
    d.setHours(0, 0, 0, 0);
    const key = d.toISOString().slice(0, 10);
    const entry = byDate.get(key);
    if (!entry) continue; // out of range
    entry.count += 1;
    if (m.source === "RECENT") entry.recent += 1;
    else if (m.source === "PASTED") entry.pasted += 1;
    else if (m.source === "EXTENSION") entry.extension += 1;
  }

  // Convert to array, sorted by date
  const out = Array.from(byDate.entries())
    .map(([date, v]) => ({ date, ...v }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalInWindow = out.reduce((s, d) => s + d.count, 0);
  const activeDays = out.filter((d) => d.count > 0).length;
  const maxInDay = out.reduce((m, d) => Math.max(m, d.count), 0);

  return Response.json({
    username,
    days: out,
    totalInWindow,
    activeDays,
    maxInDay,
    windowDays: days,
  });
}
