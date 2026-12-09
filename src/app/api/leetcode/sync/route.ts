// POST /api/leetcode/sync
// Body: { username: string }
// Calls Leetcode's matchedUser + recentSubmissionList (public, no auth).
// Persists profile + topic stats + recent-solved markers to DB.
// Returns the merged profile object for the frontend.
//
// Notes on data coverage:
//  - Public profile gives: ranking, total solved by difficulty, topic-wise
//    solve counts (via tagBadges), streak, active days.
//  - Recent submissions gives: last ~20 ACCEPTED submission slugs + timestamps
//    (these are the only *specific* problem identities we get for free).
//  - For full solved-history, user can paste problem IDs at /api/ingest,
//    or future browser extension pushes them.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { DEMO_PROFILE, DEMO_USERNAME } from "@/lib/demo-profile";
import {
  fetchMatchedUser,
  fetchRecentSubmissions,
  fetchContestRanking,
  fetchContestHistory,
  type RecentSubmission,
} from "@/lib/leetcode";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const t0 = Date.now();
  let body: { username?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const username = (body.username ?? "").trim();
  if (!username) {
    return Response.json({ error: "username required" }, { status: 400 });
  }

  try {
    const [matched, recent, contestRanking, contestHistory] = await Promise.all([
      fetchMatchedUser(username),
      fetchRecentSubmissions(username, 20).catch((e) => {
        // Recent submissions can fail intermittently; don't break sync
        console.warn("recent submissions failed:", e?.message);
        return [] as RecentSubmission[];
      }),
      fetchContestRanking(username).catch((e) => {
        console.warn("contest ranking failed:", e?.message);
        return null;
      }),
      fetchContestHistory(username).catch((e) => {
        console.warn("contest history failed:", e?.message);
        return [];
      }),
    ]);

    if (!matched) {
      await db.syncLog.create({
        data: {
          username,
          kind: "PROFILE",
          status: "ERROR",
          durationMs: Date.now() - t0,
          detail: "matchedUser returned null (user not found or rate-limited)",
        },
      });
      return Response.json(
        { error: "Leetcode user not found. Check the username (case-sensitive)." },
        { status: 404 }
      );
    }

    // Persist UserSync
    const acNum = matched.submitStatsGlobal?.acSubmissionNum ?? [];
    const total = acNum.find((a) => a.difficulty === "All")?.count ?? 0;
    const easy = acNum.find((a) => a.difficulty === "Easy")?.count ?? 0;
    const medium = acNum.find((a) => a.difficulty === "Medium")?.count ?? 0;
    const hard = acNum.find((a) => a.difficulty === "Hard")?.count ?? 0;
    const acceptedRecent = recent.filter((r) => r.statusDisplay === "Accepted");

    const user = await db.userSync.upsert({
      where: { username },
      create: {
        username,
        lastSyncedAt: new Date(),
        totalSolved: total,
        easySolved: easy,
        mediumSolved: medium,
        hardSolved: hard,
        ranking: matched.profile?.ranking ?? null,
        reputation: matched.profile?.reputation ?? 0,
        streak: matched.userCalendar?.streak ?? 0,
        totalActiveDays: matched.userCalendar?.totalActiveDays ?? 0,
        recentSlugsJson: JSON.stringify(
          acceptedRecent.map((r) => ({
            slug: r.titleSlug,
            title: r.title,
            timestamp: parseInt(r.timestamp, 10),
            lang: r.lang,
          }))
        ),
        submissionCalendarJson: matched.submissionCalendar ?? "{}",
        contestRankingJson: JSON.stringify(contestRanking),
        contestHistoryJson: JSON.stringify(contestHistory),
        profileJson: JSON.stringify(matched),
      },
      update: {
        lastSyncedAt: new Date(),
        totalSolved: total,
        easySolved: easy,
        mediumSolved: medium,
        hardSolved: hard,
        ranking: matched.profile?.ranking ?? null,
        reputation: matched.profile?.reputation ?? 0,
        streak: matched.userCalendar?.streak ?? 0,
        totalActiveDays: matched.userCalendar?.totalActiveDays ?? 0,
        recentSlugsJson: JSON.stringify(
          acceptedRecent.map((r) => ({
            slug: r.titleSlug,
            title: r.title,
            timestamp: parseInt(r.timestamp, 10),
            lang: r.lang,
          }))
        ),
        submissionCalendarJson: matched.submissionCalendar ?? "{}",
        contestRankingJson: JSON.stringify(contestRanking),
        contestHistoryJson: JSON.stringify(contestHistory),
        profileJson: JSON.stringify(matched),
      },
    });

    // Flatten tagProblemCounts (advanced/intermediate/fundamental) into a
    // single topicBadges list. Leetcode returns tagSlug (not slug) so we map.
    const tpc = matched.tagProblemCounts ?? {};
    const topicBadges = [
      ...(tpc.advanced ?? []).map((t: any) => ({ ...t, slug: t.tagSlug || t.slug, tagName: t.tagName, problemsSolved: t.problemsSolved ?? 0, level: "advanced" as const })),
      ...(tpc.intermediate ?? []).map((t: any) => ({ ...t, slug: t.tagSlug || t.slug, tagName: t.tagName, problemsSolved: t.problemsSolved ?? 0, level: "intermediate" as const })),
      ...(tpc.fundamental ?? []).map((t: any) => ({ ...t, slug: t.tagSlug || t.slug, tagName: t.tagName, problemsSolved: t.problemsSolved ?? 0, level: "fundamental" as const })),
    ];

    // Replace topic stats
    await db.topicStat.deleteMany({ where: { userSyncId: user.id } });
    if (topicBadges.length) {
      await db.topicStat.createMany({
        data: topicBadges.map((b) => ({
          userSyncId: user.id,
          topicSlug: b.slug,
          topicName: b.tagName,
          solvedCount: b.problemsSolved,
          level: b.level ?? null,
        })),
      });
    }

    // Upsert recent solved markers (RECENT source) - dedupe by user+slug
    const recentMarkers = acceptedRecent.map((r) => ({
      userSyncId: user.id,
      problemSlug: r.titleSlug,
      source: "RECENT" as const,
      solvedAt: new Date(parseInt(r.timestamp, 10) * 1000),
    }));
    for (const m of recentMarkers) {
      await db.solvedMarker.upsert({
        where: { userSyncId_problemSlug: { userSyncId: m.userSyncId, problemSlug: m.problemSlug } },
        create: m,
        update: { solvedAt: m.solvedAt, source: "RECENT" },
      });
    }
    // Try to backfill frontendId for markers from cached Problem table
    const cached = await db.problem.findMany({
      where: { titleSlug: { in: acceptedRecent.map((r) => r.titleSlug) } },
      select: { titleSlug: true, frontendId: true },
    });
    const slugToId = new Map(cached.map((c) => [c.titleSlug, c.frontendId]));
    for (const r of acceptedRecent) {
      const fid = slugToId.get(r.titleSlug);
      if (fid !== undefined) {
        await db.solvedMarker.update({
          where: { userSyncId_problemSlug: { userSyncId: user.id, problemSlug: r.titleSlug } },
          data: { problemFrontendId: fid },
        });
      }
    }

    await db.syncLog.create({
      data: {
        userSyncId: user.id,
        username,
        kind: "PROFILE",
        status: "OK",
        durationMs: Date.now() - t0,
        detail: `total=${total} easy=${easy} med=${medium} hard=${hard} topics=${topicBadges.length} recent=${acceptedRecent.length}`,
      },
    });

    return Response.json({
      username,
      syncedAt: user.lastSyncedAt,
      stats: { total, easy, medium, hard },
      ranking: user.ranking,
      streak: user.streak,
      totalActiveDays: user.totalActiveDays,
      reputation: user.reputation,
      topicBadges,
      contestRanking,
      contestHistory,
      recent: acceptedRecent.map((r) => ({
        slug: r.titleSlug,
        title: r.title,
        timestamp: parseInt(r.timestamp, 10),
        lang: r.lang,
      })),
    });
  } catch (e: any) {
    console.error("sync error", e);
    await db.syncLog.create({
      data: {
        username,
        kind: "PROFILE",
        status: "ERROR",
        durationMs: Date.now() - t0,
        detail: e?.message ?? String(e),
      },
    });
    return Response.json(
      { error: e?.message ?? "Sync failed. Leetcode may be rate-limiting; retry in a moment." },
      { status: 502 }
    );
  }
}

// GET /api/leetcode/sync?username=...
// Returns the last cached sync for a user (no Leetcode call).
export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username") ?? "";
  if (!username) return Response.json({ error: "username required" }, { status: 400 });
  const user = await db.userSync.findUnique({
    where: { username },
    include: { topicStats: true },
  });
  if (!user && username === DEMO_USERNAME) return Response.json(DEMO_PROFILE);
  if (!user) return Response.json({ error: "not synced yet" }, { status: 404 });
  return Response.json({
    username: user.username,
    syncedAt: user.lastSyncedAt,
    stats: {
      total: user.totalSolved,
      easy: user.easySolved,
      medium: user.mediumSolved,
      hard: user.hardSolved,
    },
    ranking: user.ranking,
    streak: user.streak,
    totalActiveDays: user.totalActiveDays,
    reputation: user.reputation,
    topicBadges: user.topicStats.map((t) => ({
      slug: t.topicSlug,
      tagName: t.topicName,
      problemsSolved: t.solvedCount,
      level: (t.level as any) ?? undefined,
    })),
    contestRanking: JSON.parse(user.contestRankingJson || "null"),
    contestHistory: JSON.parse(user.contestHistoryJson || "[]"),
    recent: JSON.parse(user.recentSlugsJson || "[]"),
    pasted: JSON.parse(user.pastedSolvedJson || "[]"),
  });
}
