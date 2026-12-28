import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, badRequest } from "@/lib/api";
import { generateWeeklyPlan } from "@/lib/planner";

function startOfWeek(date = new Date()) {
  const copy = new Date(date);
  const day = (copy.getDay() + 6) % 7;
  copy.setHours(0, 0, 0, 0);
  copy.setDate(copy.getDate() - day);
  return copy;
}

async function latestPlan(userId: string) {
  return prisma.workoutPlan.findFirst({
    where: { userId },
    orderBy: { weekStart: "desc" },
    include: {
      days: {
        orderBy: { dayIndex: "asc" },
        include: { exercises: { include: { exercise: true }, orderBy: { orderIndex: "asc" } } },
      },
    },
  });
}

export async function GET() {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const plan = await latestPlan(user.id);
  return NextResponse.json({ plan });
}

export async function POST() {
  const { user, error } = await withUser();
  if (error || !user) return error;
  if (!user.profile?.onboardingComplete) return badRequest("Finish onboarding before generating a plan.");

  const since = new Date();
  since.setDate(since.getDate() - 14);
  const [exercises, recent] = await Promise.all([
    prisma.exercise.findMany(),
    prisma.workoutSession.findMany({
      where: { userId: user.id, startedAt: { gte: since } },
      include: { items: { include: { exercise: true } } },
    }),
  ]);

  const generated = generateWeeklyPlan({
    profile: user.profile,
    exercises,
    history: {
      recentExerciseSlugs: recent.flatMap((session) => session.items.map((item) => item.exercise.slug)),
      completedLast14Days: recent.filter((session) => session.status === "completed").length,
    },
  });

  const plan = await prisma.workoutPlan.create({
    data: {
      userId: user.id,
      title: generated.title,
      weekStart: startOfWeek(),
      source: generated.source,
      notes: generated.notes,
      days: {
        create: generated.days.map((day) => ({
          dayIndex: day.dayIndex,
          weekday: day.weekday,
          title: day.title,
          focus: day.focus,
          warmup: day.warmup,
          recovery: day.recovery,
          status: day.status,
          exercises: {
            create: day.exercises,
          },
        })),
      },
    },
    include: {
      days: {
        orderBy: { dayIndex: "asc" },
        include: { exercises: { include: { exercise: true }, orderBy: { orderIndex: "asc" } } },
      },
    },
  });

  return NextResponse.json({ plan });
}
