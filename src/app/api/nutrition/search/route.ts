import { NextResponse } from "next/server";
import { withUser, badRequest } from "@/lib/api";
import { searchFoods } from "@/lib/usda";

export async function GET(request: Request) {
  const { error } = await withUser();
  if (error) return error;
  const q = new URL(request.url).searchParams.get("q")?.trim();
  if (!q) return badRequest("Enter a food name to search.");
  try {
    const foods = await searchFoods(q);
    return NextResponse.json({ foods, source: "USDA FoodData Central" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Food search failed" },
      { status: 502 },
    );
  }
}
