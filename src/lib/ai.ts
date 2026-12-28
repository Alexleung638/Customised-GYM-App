export type AiStatus = {
  available: boolean;
  envVar: "OPENAI_API_KEY";
  model: string;
  visionModel: string;
  baseUrl: string;
};

export function getAiStatus(): AiStatus {
  const key = process.env.OPENAI_API_KEY?.trim();
  return {
    available: Boolean(key),
    envVar: "OPENAI_API_KEY",
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    visionModel: process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini",
    baseUrl: (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
  };
}

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | Array<Record<string, unknown>>;
};

export async function chatCompletion(options: {
  messages: ChatMessage[];
  model?: string;
  json?: boolean;
  temperature?: number;
}) {
  const status = getAiStatus();
  if (!status.available) {
    const error = new Error("OPENAI_API_KEY is not configured");
    (error as Error & { code?: string }).code = "AI_UNAVAILABLE";
    throw error;
  }

  const response = await fetch(`${status.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: options.model || status.model,
      temperature: options.temperature ?? 0.3,
      response_format: options.json ? { type: "json_object" } : undefined,
      messages: options.messages,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`AI request failed (${response.status}): ${text.slice(0, 400)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("AI returned an empty response");
  return content;
}
