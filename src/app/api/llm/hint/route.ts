// GET /api/llm/hint?slug=two-sum
// STUB for future LLM integration. Returns a structured hint scaffold so the
// frontend can render it now; when an LLM API key is wired up, the structure
// stays the same and only the content becomes AI-generated.
//
// Future plan:
//   - POST /api/llm/hint with { slug, attempt? } -> real LLM call
//   - Reads cached problem content from DB (fetched via /api/leetcode/question)
//   - Returns: { summary, concepts[], approachHints[], edgeCases[], complexity }

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fetchQuestionData } from "@/lib/leetcode";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  if (!slug) return Response.json({ error: "slug required" }, { status: 400 });

  // Try cache first; if content is missing, fetch on-demand from Leetcode
  let cached = await db.problem.findUnique({ where: { id: slug } });
  if (!cached || !cached.content) {
    try {
      const q = await fetchQuestionData(slug);
      if (q) {
        cached = await db.problem.upsert({
          where: { id: slug },
          create: {
            id: slug,
            titleSlug: slug,
            frontendId: parseInt(q.questionFrontendId, 10) || 0,
            title: q.title,
            difficulty: (q.difficulty ?? "EASY").toUpperCase() as any,
            acRate: q.acRate ?? 0,
            isPaidOnly: q.isPaidOnly ?? false,
            hasSolution: q.hasSolution ?? false,
            hasVideoSolution: q.hasVideoSolution ?? false,
            topicTagsJson: JSON.stringify(q.topicTags ?? []),
            content: q.content ?? null,
            sampleTestCase: q.sampleTestCase ?? null,
            codeSnippetsJson: JSON.stringify(q.codeSnippets ?? []),
            hintsJson: JSON.stringify(q.hints ?? []),
            updatedAt: new Date(),
          },
          update: {
            content: q.content ?? null,
            sampleTestCase: q.sampleTestCase ?? null,
            codeSnippetsJson: JSON.stringify(q.codeSnippets ?? []),
            hintsJson: JSON.stringify(q.hints ?? []),
            updatedAt: new Date(),
          },
        });
      }
    } catch (e: any) {
      return Response.json(
        { error: `could not fetch problem: ${e?.message ?? "unknown"}` },
        { status: 502 }
      );
    }
  }
  if (!cached) {
    return Response.json({ error: "problem not found" }, { status: 404 });
  }

  const topicTags: { name: string; slug: string }[] = JSON.parse(
    cached.topicTagsJson || "[]"
  );
  const hints: string[] = JSON.parse(cached.hintsJson || "[]");
  const codeSnippets: { lang: string; langSlug: string; code: string }[] = JSON.parse(
    cached.codeSnippetsJson || "[]"
  );

  // Strip HTML from content (Leetcode returns HTML)
  let plainContent = cached.content ?? "";
  if (plainContent) {
    plainContent = plainContent
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Build the stub hint structure. Mark each field as `aiGenerated: false`
  // so the UI can show "stub" badges. When LLM is wired, flip to true.
  return Response.json({
    slug: cached.titleSlug,
    title: cached.title,
    frontendId: cached.frontendId,
    difficulty: cached.difficulty,
    topicTags,
    aiGenerated: false, // <-- when this is false, content is deterministic/templated
    stub: true,
    summary:
      plainContent.slice(0, 280) +
      (plainContent.length > 280 ? "…" : ""),
    concepts: topicTags.map((t) => t.name).slice(0, 4),
    approachHints: hints.slice(0, 3).map((h, i) => ({
      step: i + 1,
      text: h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
    })),
    edgeCases: [
      "empty input",
      "single-element input",
      "duplicate values",
      "maximum constraint size",
    ],
    complexity: {
      time: "see Leetcode editorial",
      space: "see Leetcode editorial",
    },
    sampleTestCase: cached.sampleTestCase ?? null,
    codeSnippets: codeSnippets.slice(0, 5),
    url: `https://leetcode.com/problems/${slug}/`,
  });
}

// POST hook reserved for future LLM-backed generation:
// Body: { slug, attempt?: string, depth?: "summary"|"hint"|"solution" }
// When a real LLM is wired, this endpoint will:
//   1. Pull the cached problem content + topicTags
//   2. Build a system prompt explaining the algorithm's view of the user's
//      coverage (which topics they've solved, prereq state, etc.)
//   3. Stream the LLM response back as NDJSON
 
export async function POST(req: NextRequest) {
  let body: {
    slug?: string;
    attempt?: string;
    depth?: "summary" | "hint" | "solution";
  } = {};

  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const slug = (body.slug ?? "").trim();
  if (!slug) return Response.json({ error: "slug required" }, { status: 400 });

  const problem = await db.problem.findUnique({ where: { id: slug } });
  if (!problem) return Response.json({ error: "Problem not found in cache" }, { status: 404 });

  const topicTags: { name: string; slug: string }[] = JSON.parse(problem.topicTagsJson || "[]");
  const depth = body.depth || "hint";

  const prompt = `Problem: ${problem.title} (${problem.difficulty})
Topics: ${topicTags.map((t) => t.name).join(", ")}
Statement:
${(problem.content || "").replace(/<[^>]+>/g, " ").slice(0, 1500)}

${body.attempt ? `User's current code attempt:\n${body.attempt}\n` : ""}

Task: Provide guidance for this problem at depth level "${depth}".
- If depth is "summary": Explain the core problem concept and intuitive goal in 2-3 sentences.
- If depth is "hint": Give 3 progressive conceptual hints without giving away the full code. Mention common edge cases.
- If depth is "solution": Provide high-level algorithmic steps, optimal time/space complexity, and a concise code template in Python or TypeScript.

Return clean, structured markdown.`;

  try {
    const { createChatCompletion } = await import("@/lib/ai-client");
    const aiResult = await createChatCompletion([
      {
        role: "system",
        content: "You are an expert algorithms mentor helping a developer solve LeetCode problems without spoiling the solution prematurely.",
      },
      { role: "user", content: prompt },
    ], { max_tokens: 3000, temperature: 0.6 });

    return Response.json({
      slug,
      depth,
      aiGenerated: true,
      content: aiResult.content,
      reasoning: aiResult.reasoning,
      model: aiResult.model,
    });
  } catch (e: any) {
    return Response.json(
      { error: `AI generation error: ${e?.message ?? "unknown"}` },
      { status: 500 }
    );
  }
}
