import { NextResponse } from "next/server";
import { z } from "zod";
import { withUser, badRequest } from "@/lib/api";
import { getFoodNutrition } from "@/lib/usda";

const schema = z.object({
  fdcId: z.number().int().positive(),
  portionGrams: z.number().positive().max(5000),
});

export async function POST(request: Request) {
  const { error } = await withUser();
  if (error) return error;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Provide a USDA food id and a portion in grams.");
  try {
    const nutrition = await getFoodNutrition(parsed.data.fdcId, parsed.data.portionGrams);
    return NextResponse.json({ nutrition });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Nutrition lookup failed" },
      { status: 502 },
    );
  }
}
