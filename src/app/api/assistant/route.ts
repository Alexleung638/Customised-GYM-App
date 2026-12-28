import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, badRequest, unavailable } from "@/lib/api";
import { getAiStatus, chatCompletion } from "@/lib/ai";
import { serializeProfile } from "@/lib/profile";
import { isMinorProfile, MINOR_NUTRITION_NOTICE, MINOR_TRAINING_NOTICE } from "@/lib/minor";
import { parseJson } from "@/lib/json";

export async function GET() {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const messages = await prisma.chatMessage.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  return NextResponse.json({
    messages,
    ai: getAiStatus(),
  });
}

export async function POST(request: Request) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  if (!getAiStatus().available) return unavailable("AI fitness assistant", "OPENAI_API_KEY");
  const body = (await request.json().catch(() => null)) as { message?: string } | null;
  if (!body?.message?.trim()) return badRequest("Enter a message.");

  const [workouts, meals, plan, analyses, history] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { userId: user.id },
      orderBy: { startedAt: "desc" },
      take: 8,
      include: { items: { include: { exercise: true, sets: true } } },
    }),
    prisma.mealEntry.findMany({
      where: { userId: user.id },
      orderBy: { eatenAt: "desc" },
      take: 6,
      include: { components: true },
    }),
    prisma.workoutPlan.findFirst({
      where: { userId: user.id },
      orderBy: { weekStart: "desc" },
      include: { days: { include: { exercises: { include: { exercise: true } } } } },
    }),
    prisma.analysisResult.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.chatMessage.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const minor = isMinorProfile(user.profile || {});
  const context = {
    profile: serializeProfile(user.profile),
    recordedWorkouts: workouts.map((session) => ({
      title: session.title,
      status: session.status,
      startedAt: session.startedAt,
      exercises: session.items.map((item) => ({
        name: item.exercise.name,
        sets: item.sets.map((set) => ({
          reps: set.reps,
          weightKg: set.weightKg,
          completed: set.completed,
        })),
      })),
    })),
    recordedMeals: meals.map((meal) => ({
      title: meal.title,
      confirmed: meal.confirmed,
      components: meal.components.map((component) => ({
        name: component.name,
        portionGrams: component.portionGrams,
        nutritionSource: component.nutritionSource,
        nutrition: parseJson(component.nutritionJson, null),
      })),
    })),
    currentPlan: plan
      ? {
          title: plan.title,
          notes: plan.notes,
          days: plan.days.map((day) => ({
            weekday: day.weekday,
            title: day.title,
            status: day.status,
            exercises: day.exercises.map((item) => item.exercise.name),
          })),
        }
      : null,
    analyses: analyses.map((analysis) => ({
      exerciseName: analysis.exerciseName,
      status: analysis.status,
      result: parseJson(analysis.resultJson, null),
    })),
  };

  await prisma.chatMessage.create({
    data: { userId: user.id, role: "user", content: body.message.trim() },
  });

  try {
    const answer = await chatCompletion({
      messages: [
        {
          role: "system",
          content: [
            "You are a fitness assistant inside this app.",
            "Use only the authorised user data provided. If a record is missing, say it is not in the saved history.",
            "Do not invent workouts, meals, nutrition numbers, pose measurements, or analysis results.",
            "Distinguish recorded data, AI suggestions, estimates, and unmeasured information.",
            "No medical diagnosis, treatment, injury prediction, or claims that you replace a trainer.",
            "Do not recommend heavier weights just because a set was completed.",
            minor ? `${MINOR_NUTRITION_NOTICE} ${MINOR_TRAINING_NOTICE}` : "Do not centre advice on body weight or appearance.",
          ].join(" "),
        },
        {
          role: "user",
          content: `Authorised app data:\n${JSON.stringify(context)}\n\nRecent chat:\n${history
            .reverse()
            .map((message) => `${message.role}: ${message.content}`)
            .join("\n")}\n\nQuestion: ${body.message.trim()}`,
        },
      ],
    });

    const saved = await prisma.chatMessage.create({
      data: {
        userId: user.id,
        role: "assistant",
        content: answer,
        metaJson: JSON.stringify({ usedRecordedData: true, minorSafeguards: minor }),
      },
    });
    return NextResponse.json({ message: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Assistant failed" },
      { status: 502 },
    );
  }
}

export async function DELETE() {
  const { user, error } = await withUser();
  if (error || !user) return error;
  await prisma.chatMessage.deleteMany({ where: { userId: user.id } });
  return NextResponse.json({ ok: true });
}
