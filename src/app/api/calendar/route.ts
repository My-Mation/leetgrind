// GET /api/calendar?username=...&days=365
// Returns per-day submission counts from Leetcode's OFFICIAL submissionCalendar
// (the same data that powers the heatmap on the Leetcode profile page).
//
// The raw data is a JSON-encoded string mapping epoch-second timestamps (as strings)
// to submission counts, e.g. '{"1767744000": 2, "1785974400": 20}'.
//
// Also merges in SolvedMarkers (RECENT/PASTED/EXTENSION) for days that fall in range
// but aren't in the Leetcode calendar (e.g. when the user has pasted solved IDs that
// predate their Leetcode activity, or if the official calendar is incomplete).
//
// Returns: {
//   days: [{ date: 'YYYY-MM-DD', count, leetcode, pasted, recent, extension }],
//   totalInWindow, activeDays, maxInDay, windowDays,
//   streak, totalActiveDays, // from Leetcode calendar metadata
//   source: 'official' | 'derived'  // 'derived' = no official calendar, fell back to markers only
// }

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { DEMO_USERNAME, getDemoCalendar } from "@/lib/demo-profile";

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
  if (!user && username === DEMO_USERNAME) return Response.json(getDemoCalendar(days));
  if (!user) return Response.json({ error: "not synced" }, { status: 404 });

  // Parse the official Leetcode submission calendar
  let officialCal: Record<string, number> = {};
  try {
    officialCal = JSON.parse(user.submissionCalendarJson || "{}");
  } catch {
    officialCal = {};
  }
  const hasOfficial = Object.keys(officialCal).length > 0;

  // Build day buckets for the last `days` days
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startMs = today.getTime() - (days - 1) * 86400_000;
  const byDate = new Map<string, {
    count: number;
    leetcode: number;
    pasted: number;
    recent: number;
    extension: number;
  }>();
  for (let i = 0; i < days; i++) {
    const d = new Date(startMs + i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    byDate.set(key, { count: 0, leetcode: 0, pasted: 0, recent: 0, extension: 0 });
  }

  // Helper: epoch-seconds -> YYYY-MM-DD (UTC, matching Leetcode's encoding)
  const epochToKey = (epochSec: number): string => {
    const d = new Date(epochSec * 1000);
    // Leetcode's calendar uses the UTC midnight of the submission day.
    // Normalize to UTC midnight.
    d.setUTCHours(0, 0, 0, 0);
    return d.toISOString().slice(0, 10);
  };

  // Apply official calendar entries
  for (const [ts, cnt] of Object.entries(officialCal)) {
    const key = epochToKey(parseInt(ts, 10));
    const entry = byDate.get(key);
    if (!entry) continue; // out of window
    entry.leetcode += cnt;
    entry.count += cnt;
  }

  // Also apply SolvedMarkers — but ONLY for RECENT and EXTENSION sources.
  // PASTED markers are user-added and their solvedAt is "now" (when the user
  // pasted them), NOT when they actually solved the problem. Counting them
  // would inflate today's cell with e.g. 128 submissions, which is wrong.
  // The official Leetcode submissionCalendar already covers real activity.
  for (const m of user.solvedMarkers) {
    if (m.source !== "RECENT" && m.source !== "EXTENSION") continue;
    const d = new Date(m.solvedAt);
    d.setHours(0, 0, 0, 0);
    const key = d.toISOString().slice(0, 10);
    const entry = byDate.get(key);
    if (!entry) continue;
    // Only count if not already covered by official leetcode calendar
    if (entry.leetcode === 0) {
      entry.count += 1;
      if (m.source === "RECENT") entry.recent += 1;
      else entry.extension += 1;
    }
  }

  // Convert to sorted array
  const out = Array.from(byDate.entries())
    .map(([date, v]) => ({ date, ...v }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalInWindow = out.reduce((s, d) => s + d.count, 0);
  const activeDays = out.filter((d) => d.count > 0).length;
  const maxInDay = out.reduce((m, d) => Math.max(m, d.count), 0);

  // Compute current streak (consecutive days up to today with submissions > 0)
  let streak = 0;
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i].count > 0) streak += 1;
    else if (i === out.length - 1) {
      // today is 0 — streak is broken only if today is the latest day; allow up to yesterday
      continue;
    } else break;
  }

  // Count total active days from the official calendar (across all years, not just window)
  let totalActiveDaysAllTime = 0;
  for (const cnt of Object.values(officialCal)) {
    if (cnt > 0) totalActiveDaysAllTime += 1;
  }

  return Response.json({
    username,
    days: out,
    totalInWindow,
    activeDays,
    maxInDay,
    windowDays: days,
    streak,
    totalActiveDays: totalActiveDaysAllTime,
    source: hasOfficial ? "official" : "derived",
    hasOfficialCalendar: hasOfficial,
  });
}
