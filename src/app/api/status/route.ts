import { NextResponse } from "next/server";
import { getAiStatus } from "@/lib/ai";
import { usdaConfigured } from "@/lib/usda";

export async function GET() {
  const ai = getAiStatus();
  return NextResponse.json({
    usda: {
      available: usdaConfigured(),
      envVar: "USDA_FDC_API_KEY",
      fallback: "DEMO_KEY",
    },
    ai: {
      available: ai.available,
      envVar: ai.envVar,
      model: ai.model,
      visionModel: ai.visionModel,
    },
    pose: {
      available: true,
      model: "MediaPipe Pose Landmarker (browser)",
    },
  });
}
