import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, badRequest, unavailable } from "@/lib/api";
import { getAiStatus, chatCompletion } from "@/lib/ai";
import { serializeProfile } from "@/lib/profile";
import { isMinorProfile, MINOR_NUTRITION_NOTICE } from "@/lib/minor";
import { parseJson } from "@/lib/json";

export async function POST(request: Request) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  if (!getAiStatus().available) return unavailable("Nutrition assistant", "OPENAI_API_KEY");
  const body = (await request.json().catch(() => null)) as { question?: string } | null;
  if (!body?.question?.trim()) return badRequest("Ask a nutrition question.");

  const meals = await prisma.mealEntry.findMany({
    where: { userId: user.id, confirmed: true },
    orderBy: { eatenAt: "desc" },
    take: 8,
    include: { components: true },
  });

  const minor = isMinorProfile(user.profile || {});
  const recorded = meals.map((meal) => ({
    title: meal.title,
    eatenAt: meal.eatenAt,
    components: meal.components.map((component) => ({
      name: component.name,
      portionGrams: component.portionGrams,
      nutrition: parseJson(component.nutritionJson, null),
      nutritionSource: component.nutritionSource,
    })),
  }));

  try {
    const answer = await chatCompletion({
      messages: [
        {
          role: "system",
          content: [
            "You are a careful nutrition educator inside a fitness app.",
            "Use only the recorded meals provided. Do not invent meals, nutrition numbers, or deficiencies.",
            "Nutrition numbers may be repeated only if they appear in the recorded data and came from USDA FoodData Central.",
            "No medical claims, diagnosis, or treatment.",
            "Respect dietary preferences and allergies.",
            minor
              ? MINOR_NUTRITION_NOTICE +
                " Do not give calorie limits, deficits, weight-loss programmes, restrictive diets, body-weight targets, skipped meals, or compensatory exercise."
              : "Do not prescribe extreme restriction. Prefer balanced, varied meals.",
            "Distinguish recorded data, estimates, and general education.",
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify({
            question: body.question,
            profile: serializeProfile(user.profile),
            recordedMeals: recorded,
          }),
        },
      ],
    });
    return NextResponse.json({
      answer,
      sources: {
        recordedMeals: recorded.length,
        profile: true,
        nutritionDatabase: "USDA FoodData Central when meals include lookup results",
      },
      minorSafeguards: minor,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Nutrition assistant failed" },
      { status: 502 },
    );
  }
}
