/**
 * NVIDIA AI Client (openai/gpt-oss-20b)
 *
 * Direct REST implementation using standard fetch (zero external dependencies).
 * Supports reasoning extraction (reasoning_content) and answer completion.
 */

const NVIDIA_BASE_URL = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY || process.env.LLM_API_KEY || "";
const NVIDIA_MODEL = process.env.NVIDIA_MODEL || "openai/gpt-oss-20b";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AICompletionResult {
  content: string;
  reasoning?: string | null;
  model: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export async function createChatCompletion(
  messages: ChatMessage[],
  options: {
    temperature?: number;
    max_tokens?: number;
    reasoning_effort?: "low" | "medium" | "high";
  } = {}
): Promise<AICompletionResult> {
  if (!NVIDIA_API_KEY) {
    throw new Error("NVIDIA_API_KEY is not configured in .env");
  }

  const endpoint = `${NVIDIA_BASE_URL.replace(/\/+$/, "")}/chat/completions`;
  const body = {
    model: NVIDIA_MODEL,
    messages,
    temperature: options.temperature ?? 0.7,
    max_tokens: options.max_tokens ?? 2048,
    stream: false,
    reasoning_effort: options.reasoning_effort ?? "medium",
  };

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${NVIDIA_API_KEY}`,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify(body),
    // 15s timeout for fast UI response with graceful heuristic fallback
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    throw new Error(`NVIDIA API HTTP ${res.status}: ${errorText.slice(0, 300)}`);
  }

  const json = await res.json();
  const choice = json.choices?.[0];
  if (!choice || !choice.message) {
    throw new Error("Invalid response format from NVIDIA API");
  }

  const message = choice.message;
  const reasoning = message.reasoning_content || message.reasoning || null;
  let content = message.content || "";

  // If content is empty but reasoning is present (e.g. max_tokens cutoff), provide a clean summary
  if (!content && reasoning) {
    content = reasoning.slice(-500).trim();
  }

  return {
    content,
    reasoning,
    model: json.model || NVIDIA_MODEL,
    usage: json.usage,
  };
}
