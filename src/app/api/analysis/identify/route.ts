import { NextResponse } from "next/server";
import { withUser, badRequest, unavailable } from "@/lib/api";
import { getAiStatus, chatCompletion } from "@/lib/ai";

const KEYS = [
  "shoulder-press",
  "bench-press",
  "squat",
  "deadlift",
  "curl",
  "lateral-raise",
  "lunge",
  "row",
  "push-up",
  "other",
];

export async function POST(request: Request) {
  const { error } = await withUser();
  if (error) return error;
  if (!getAiStatus().available) return unavailable("Exercise identification", "OPENAI_API_KEY");
  const body = (await request.json().catch(() => null)) as { imageDataUrl?: string } | null;
  if (!body?.imageDataUrl?.startsWith("data:image/")) return badRequest("Provide a video frame.");

  try {
    const content = await chatCompletion({
      model: getAiStatus().visionModel,
      json: true,
      messages: [
        {
          role: "system",
          content: `Identify the exercise in this gym frame. Choose one key from: ${KEYS.join(", ")}. Return JSON {"exerciseKey":string,"exerciseName":string,"confidence":number,"uncertainty":string}. If unsure, use other and lower confidence. Do not invent measurements.`,
        },
        {
          role: "user",
          content: [
            { type: "text", text: "What exercise is being performed?" },
            { type: "image_url", image_url: { url: body.imageDataUrl } },
          ],
        },
      ],
    });
    const parsed = JSON.parse(content) as {
      exerciseKey?: string;
      exerciseName?: string;
      confidence?: number;
      uncertainty?: string;
    };
    const exerciseKey = KEYS.includes(parsed.exerciseKey || "") ? parsed.exerciseKey : "other";
    return NextResponse.json({
      exerciseKey,
      exerciseName: parsed.exerciseName || exerciseKey,
      confidence: parsed.confidence ?? 0.4,
      uncertainty: parsed.uncertainty || "Confirm the exercise before relying on the analysis.",
      source: "vision-model",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Exercise identification failed" },
      { status: 502 },
    );
  }
}
