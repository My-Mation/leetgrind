import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface RecommendedTopic {
  slug: string;
  name: string;
  reason: string;
}

export async function POST(req: NextRequest) {
  const t0 = Date.now();
  try {
    const body = await req.json().catch(() => ({}));
    const { username } = body;
    if (!username) return Response.json({ error: "username required" }, { status: 400 });

    const user = await db.userSync.findUnique({
      where: { username },
      include: { topicStats: true },
    });
    if (!user) return Response.json({ error: "not synced" }, { status: 404 });

    // Fetch all available topics with problem counts
    const allTopics = await db.topic.findMany({ where: { problemCount: { gt: 0 } } });

    // Prepare list of topics solved so far
    const solvedTopics = user.topicStats
      .filter((t) => t.solvedCount > 0)
      .map((t) => ({ name: t.topicName, slug: t.topicSlug, count: t.solvedCount }));

    // Pre-calculate heuristic/fallback topics (topics with 0 or lowest solve count but available problems)
    const topicMap = new Map(allTopics.map((t) => [t.slug, t.name]));
    const solvedSlugs = new Set(solvedTopics.map((st) => st.slug));
    
    // Pick unsolved or low-solve topics sorted by problem availability
    const fallbackTopics: RecommendedTopic[] = allTopics
      .filter((t) => !solvedSlugs.has(t.slug))
      .slice(0, 5)
      .map((t) => ({
        slug: t.slug,
        name: t.name,
        reason: `Expand your coverage by diving into ${t.name} (${t.problemCount} available problems).`,
      }));

    // If no unsolved topics exist, fallback to developing ones
    if (fallbackTopics.length < 5) {
      const developing = solvedTopics.sort((a, b) => a.count - b.count);
      for (const d of developing) {
        if (fallbackTopics.length >= 5) break;
        if (!fallbackTopics.some((ft) => ft.slug === d.slug)) {
          fallbackTopics.push({
            slug: d.slug,
            name: d.name,
            reason: `Strengthen your fundamentals in ${d.name} (${d.count} solved so far).`,
          });
        }
      }
    }

    const hasLLM = !!process.env.NVIDIA_API_KEY || (!!process.env.LLM_API_KEY && !!process.env.LLM_API_URL);

    if (!hasLLM) {
      return Response.json({
        aiGenerated: false,
        topics: fallbackTopics,
        source: "fallback",
        durationMs: Date.now() - t0,
      });
    }

    // Call LLM
    try {
      const { createChatCompletion } = await import("@/lib/ai-client");
      const systemPrompt = `You are an expert LeetCode study planner. Given a user's solved topics summary, recommend 5 target topics they should learn/practice next to broaden their skills effectively.
Available topics in our database:
${allTopics.map((t) => `- ${t.name} (slug: "${t.slug}", ${t.problemCount} total problems)`).join("\n")}

Respond strictly in JSON format as an array of objects:
[
  { "slug": "<valid_topic_slug>", "name": "<topic_name>", "reason": "<short 1-sentence explanation of why this topic is recommended next based on their current progress>" }
]
Use ONLY valid topic slugs from the list provided above.`;

      const userPrompt = `User's Solved Topics Progress:
${solvedTopics.length > 0 ? solvedTopics.map((t) => `- ${t.name} (${t.slug}): ${t.count} solved`).join("\n") : "No topics solved yet."}`;

      const aiResult = await createChatCompletion(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        { max_tokens: 800, temperature: 0.5 }
      );

      if (aiResult.content) {
        const jsonMatch = aiResult.content.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const validTopics: RecommendedTopic[] = parsed
              .filter((item: any) => item && typeof item.slug === "string" && topicMap.has(item.slug))
              .slice(0, 5)
              .map((item: any) => ({
                slug: item.slug,
                name: topicMap.get(item.slug) ?? item.name ?? item.slug,
                reason: item.reason ?? `Recommended topic to build mastery in ${item.slug}.`,
              }));

            if (validTopics.length > 0) {
              return Response.json({
                aiGenerated: true,
                topics: validTopics,
                source: "llm",
                model: aiResult.model,
                durationMs: Date.now() - t0,
              });
            }
          }
        }
      }
    } catch (e: any) {
      console.warn("LLM next topics API call failed, using fallback heuristic:", e?.message);
    }

    return Response.json({
      aiGenerated: false,
      topics: fallbackTopics,
      source: "fallback",
      durationMs: Date.now() - t0,
    });
  } catch (err: any) {
    return Response.json({ error: err?.message ?? "server error" }, { status: 500 });
  }
}
