// GET /api/mastery?username=...&dailyTarget=2
// Returns estimated days to "master" each topic based on coverage.
//
// Mastery definition (per topic):
//   - 70% of all free problems in that topic solved = "mastered"
//   - 30% = "developing", 50% = "proficient", 70%+ = "mastered"
//
// Estimate:
//   remaining = max(0, ceil(total * 0.7) - solved)
//   days = remaining / dailyTarget
//
// Returns: { topics: [{ slug, name, level, solved, total, masteryNeeded, remaining, daysAtTarget, masteryPct }] }

import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MASTERY_PCT = 0.7; // 70% to be "mastered"

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username") ?? "";
  const dailyTarget = Math.max(1, Math.min(20, parseInt(req.nextUrl.searchParams.get("dailyTarget") || "2", 10)));
  if (!username) return Response.json({ error: "username required" }, { status: 400 });

  const user = await db.userSync.findUnique({
    where: { username },
    include: { topicStats: true },
  });
  if (!user) return Response.json({ error: "not synced" }, { status: 404 });

  // Get total problem count per topic (from cached Topic table)
  const topics = await db.topic.findMany({
    where: { problemCount: { gt: 0 } },
  });

  const topicsWithMastery = topics
    .map((t) => {
      const stat = user.topicStats.find((s) => s.topicSlug === t.slug);
      const solved = stat?.solvedCount ?? 0;
      const total = t.problemCount;
      const masteryNeeded = Math.ceil(total * MASTERY_PCT);
      const remaining = Math.max(0, masteryNeeded - solved);
      const daysAtTarget = dailyTarget > 0 ? Math.ceil(remaining / dailyTarget) : Infinity;
      const masteryPct = total > 0 ? (solved / total) * 100 : 0;
      const level: "novice" | "developing" | "proficient" | "mastered" =
        masteryPct >= 70
          ? "mastered"
          : masteryPct >= 50
          ? "proficient"
          : masteryPct >= 30
          ? "developing"
          : "novice";
      return {
        slug: t.slug,
        name: t.name,
        level,
        solved,
        total,
        masteryNeeded,
        remaining,
        daysAtTarget: isFinite(daysAtTarget) ? daysAtTarget : null,
        masteryPct: Math.round(masteryPct * 10) / 10,
        leetcodeLevel: stat?.level ?? null,
      };
    })
    .sort((a, b) => b.remaining - a.remaining); // most work needed first

  // Overall: aggregate
  const totalProblemsAll = topics.reduce((s, t) => s + t.problemCount, 0);
  const totalSolvedAll = topicsWithMastery.reduce(
    (s, t) => s + Math.min(t.solved, t.total),
    0
  );
  // Note: totalSolvedAll != user.totalSolved because one problem can have multiple topics.
  // We use the topic-level counts as the unit here.
  const overallMasteryNeeded = Math.ceil(totalProblemsAll * MASTERY_PCT);
  const overallRemaining = Math.max(0, overallMasteryNeeded - totalSolvedAll);
  const overallDaysAtTarget = Math.ceil(overallRemaining / dailyTarget);
  const overallPct = totalProblemsAll > 0 ? (totalSolvedAll / totalProblemsAll) * 100 : 0;

  // Topic groups
  const mastered = topicsWithMastery.filter((t) => t.level === "mastered").length;
  const proficient = topicsWithMastery.filter((t) => t.level === "proficient").length;
  const developing = topicsWithMastery.filter((t) => t.level === "developing").length;
  const novice = topicsWithMastery.filter((t) => t.level === "novice").length;

  return Response.json({
    username,
    dailyTarget,
    masteryThreshold: MASTERY_PCT,
    topics: topicsWithMastery,
    overall: {
      totalProblems: totalProblemsAll,
      totalSolved: totalSolvedAll,
      masteryNeeded: overallMasteryNeeded,
      remaining: overallRemaining,
      daysAtTarget: overallDaysAtTarget,
      masteryPct: Math.round(overallPct * 10) / 10,
      mastered,
      proficient,
      developing,
      novice,
      totalTopics: topicsWithMastery.length,
    },
  });
}
