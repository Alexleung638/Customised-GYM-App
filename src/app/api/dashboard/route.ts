import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser } from "@/lib/api";
import { serializeProfile } from "@/lib/profile";
import { serializeSession } from "@/lib/workouts";
import { parseJson } from "@/lib/json";

function startOfWeek(date = new Date()) {
  const copy = new Date(date);
  const day = (copy.getDay() + 6) % 7;
  copy.setHours(0, 0, 0, 0);
  copy.setDate(copy.getDate() - day);
  return copy;
}

export async function GET() {
  const { user, error } = await withUser();
  if (error || !user) return error;

  const weekStart = startOfWeek();
  const [sessions, meals, plan, analyses] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { userId: user.id },
      orderBy: { startedAt: "desc" },
      take: 8,
      include: {
        items: {
          orderBy: { orderIndex: "asc" },
          include: { exercise: true, sets: { orderBy: { setIndex: "asc" } } },
        },
      },
    }),
    prisma.mealEntry.findMany({
      where: { userId: user.id },
      orderBy: { eatenAt: "desc" },
      take: 5,
      include: { components: true },
    }),
    prisma.workoutPlan.findFirst({
      where: { userId: user.id },
      orderBy: { weekStart: "desc" },
      include: {
        days: {
          orderBy: { dayIndex: "asc" },
          include: { exercises: { include: { exercise: true }, orderBy: { orderIndex: "asc" } } },
        },
      },
    }),
    prisma.analysisResult.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
  ]);

  const weekSessions = sessions.filter((session) => session.startedAt >= weekStart && session.status === "completed");
  const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][new Date().getDay()];
  const todayPlan = plan?.days.find((day) => day.weekday === weekday) || null;

  const completedSets = sessions
    .filter((session) => session.status === "completed")
    .flatMap((session) => session.items.flatMap((item) => item.sets.filter((set) => set.completed)));

  return NextResponse.json({
    profile: serializeProfile(user.profile),
    todayPlan: todayPlan
      ? {
          id: todayPlan.id,
          title: todayPlan.title,
          weekday: todayPlan.weekday,
          status: todayPlan.status,
          focus: todayPlan.focus,
          exercises: todayPlan.exercises.map((item) => ({
            name: item.exercise.name,
            sets: item.sets,
            reps: item.reps,
          })),
        }
      : null,
    recentSessions: sessions.map(serializeSession),
    weeklyActivity: {
      completedSessions: weekSessions.length,
      completedSets: weekSessions.reduce(
        (sum, session) => sum + session.items.reduce((inner, item) => inner + item.sets.filter((set) => set.completed).length, 0),
        0,
      ),
    },
    consistency: {
      completedLast8: sessions.filter((session) => session.status === "completed").length,
    },
    exerciseProgress: completedSets.length
      ? {
          loggedSets: completedSets.length,
          lastLoadKg: [...completedSets].reverse().find((set) => set.weightKg != null)?.weightKg ?? null,
        }
      : null,
    recentMeals: meals.map((meal) => ({
      id: meal.id,
      title: meal.title,
      eatenAt: meal.eatenAt,
      confirmed: meal.confirmed,
      components: meal.components.map((component) => component.name),
    })),
    recentAnalyses: analyses.map((analysis) => ({
      id: analysis.id,
      exerciseName: analysis.exerciseName,
      status: analysis.status,
      createdAt: analysis.createdAt,
      summary: parseJson<{ headline?: string }>(analysis.resultJson, {}).headline || null,
    })),
  });
}
