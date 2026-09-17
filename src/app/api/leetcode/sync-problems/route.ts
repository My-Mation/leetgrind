// POST /api/leetcode/sync-problems
// Fetches ALL Leetcode questions (3000+) and caches them to DB.
// Runs in parallel batches (8 pages at a time) so total sync is ~5-10s.
// Returns a streaming JSON-line response with progress: {done, total}
// so the frontend can show a live progress bar.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fetchQuestionListPage, type QuestionListItem } from "@/lib/leetcode";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BATCH = 8; // parallel pages in flight
const PAGE = 50;

function normalizeDifficulty(d: string): "EASY" | "MEDIUM" | "HARD" {
  if (d?.toUpperCase() === "EASY") return "EASY";
  if (d?.toUpperCase() === "MEDIUM") return "MEDIUM";
  return "HARD";
}

async function upsertPage(items: QuestionListItem[]) {
  // Upsert each problem in a single transaction
  await db.$transaction(
    items.map((q) =>
      db.problem.upsert({
        where: { id: q.titleSlug },
        create: {
          id: q.titleSlug,
          titleSlug: q.titleSlug,
          frontendId: parseInt(q.questionFrontendId, 10) || 0,
          title: q.title,
          difficulty: normalizeDifficulty(q.difficulty),
          acRate: q.acRate ?? 0,
          isPaidOnly: q.isPaidOnly ?? false,
          hasSolution: q.hasSolution ?? false,
          hasVideoSolution: q.hasVideoSolution ?? false,
          status: q.status ?? null,
          topicTagsJson: JSON.stringify(q.topicTags ?? []),
          updatedAt: new Date(),
        },
        update: {
          frontendId: parseInt(q.questionFrontendId, 10) || 0,
          title: q.title,
          difficulty: normalizeDifficulty(q.difficulty),
          acRate: q.acRate ?? 0,
          isPaidOnly: q.isPaidOnly ?? false,
          hasSolution: q.hasSolution ?? false,
          hasVideoSolution: q.hasVideoSolution ?? false,
          status: q.status ?? null,
          topicTagsJson: JSON.stringify(q.topicTags ?? []),
          updatedAt: new Date(),
        },
      })
    )
  );
  // Refresh Topic table (deduped)
  const topicSet = new Map<string, string>(); // slug -> name
  for (const q of items) {
    for (const t of q.topicTags ?? []) {
      topicSet.set(t.slug, t.name);
    }
  }
  for (const [slug, name] of topicSet) {
    await db.topic.upsert({
      where: { slug },
      create: { id: slug, slug, name },
      update: { name, updatedAt: new Date() },
    });
  }
}

async function recomputeTopicCounts() {
  // For each topic, count problems with that tag
  const topics = await db.topic.findMany();
  for (const t of topics) {
    const cnt = await db.problem.count({
      where: {
        isPaidOnly: false,
        topicTagsJson: { contains: `"slug":"${t.slug}"` },
      },
    });
    await db.topic.update({ where: { slug: t.slug }, data: { problemCount: cnt } });
  }
}

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const log = (obj: any) =>
        controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      const t0 = Date.now();
      try {
        // First probe to learn total
        const first = await fetchQuestionListPage(0, PAGE);
        const total = first.total;
        const totalPages = Math.ceil(total / PAGE);
        log({ type: "start", total, totalPages, page: PAGE });

        // Upsert page 0
        await upsertPage(first.questions);
        log({ type: "progress", done: first.questions.length, total });

        // Remaining pages, parallel batches
        for (let batchStart = 1; batchStart < totalPages; batchStart += BATCH) {
          const batchEnd = Math.min(batchStart + BATCH, totalPages);
          const pages = await Promise.all(
            Array.from({ length: batchEnd - batchStart }, (_, i) =>
              fetchQuestionListPage((batchStart + i) * PAGE, PAGE)
            )
          );
          // Concatenate and upsert all at once
          const all = pages.flatMap((p) => p.questions);
          await upsertPage(all);
          const done = first.questions.length + (batchEnd - 1) * PAGE + all.length;
          log({ type: "progress", done, total });
        }

        // Recompute topic counts
        await recomputeTopicCounts();

        const finalCount = await db.problem.count();
        const topicCount = await db.topic.count();
        await db.syncLog.create({
          data: {
            username: "_system_",
            kind: "PROBLEMS",
            status: "OK",
            durationMs: Date.now() - t0,
            detail: `problems=${finalCount} topics=${topicCount}`,
          },
        });
        log({
          type: "done",
          problems: finalCount,
          topics: topicCount,
          durationMs: Date.now() - t0,
        });
      } catch (e: any) {
        log({ type: "error", message: e?.message ?? String(e) });
        await db.syncLog.create({
          data: {
            username: "_system_",
            kind: "PROBLEMS",
            status: "ERROR",
            durationMs: Date.now() - t0,
            detail: e?.message ?? String(e),
          },
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

// GET: returns current cache status (count + last sync)
export async function GET() {
  const count = await db.problem.count();
  const topicCount = await db.topic.count();
  const lastSync = await db.syncLog.findFirst({
    where: { username: "_system_", kind: "PROBLEMS", status: "OK" },
    orderBy: { createdAt: "desc" },
  });
  return Response.json({
    cached: count,
    topics: topicCount,
    lastSyncedAt: lastSync?.createdAt ?? null,
    durationMs: lastSync?.durationMs ?? null,
  });
}
