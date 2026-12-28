import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser } from "@/lib/api";

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export async function GET(request: Request) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const exerciseId = new URL(request.url).searchParams.get("exerciseId");

  const sessions = await prisma.workoutSession.findMany({
    where: { userId: user.id, status: "completed" },
    orderBy: { startedAt: "asc" },
    include: {
      items: { include: { exercise: true, sets: true } },
    },
  });

  const analyses = await prisma.analysisResult.findMany({
    where: { userId: user.id, status: "completed" },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const now = new Date();
  const weekStart = startOfDay(now);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const weeklySessions = sessions.filter((session) => session.startedAt >= weekStart);
  const monthlySessions = sessions.filter((session) => session.startedAt >= monthStart);

  const weeklyDays = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart);
    day.setDate(weekStart.getDate() + index);
    const next = new Date(day);
    next.setDate(day.getDate() + 1);
    const count = sessions.filter((session) => session.startedAt >= day && session.startedAt < next).length;
    return { date: day.toISOString().slice(0, 10), sessions: count };
  });

  const monthlyWeeks: Array<{ label: string; sessions: number }> = [];
  for (let i = 3; i >= 0; i -= 1) {
    const start = new Date(weekStart);
    start.setDate(weekStart.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    monthlyWeeks.push({
      label: start.toISOString().slice(5, 10),
      sessions: sessions.filter((session) => session.startedAt >= start && session.startedAt < end).length,
    });
  }

  const exerciseCounts = new Map<string, { id: string; name: string; sessions: number; sets: number }>();
  for (const session of monthlySessions) {
    for (const item of session.items) {
      const current = exerciseCounts.get(item.exerciseId) || {
        id: item.exerciseId,
        name: item.exercise.name,
        sessions: 0,
        sets: 0,
      };
      current.sessions += 1;
      current.sets += item.sets.filter((set) => set.completed).length;
      exerciseCounts.set(item.exerciseId, current);
    }
  }

  let exerciseHistory = null;
  if (exerciseId) {
    exerciseHistory = sessions
      .map((session) => {
        const item = session.items.find((row) => row.exerciseId === exerciseId);
        if (!item) return null;
        return {
          sessionId: session.id,
          date: session.startedAt,
          title: session.title,
          sets: item.sets.map((set) => ({
            setIndex: set.setIndex,
            reps: set.reps,
            weightKg: set.weightKg,
            completed: set.completed,
          })),
        };
      })
      .filter(Boolean);
  }

  const loadTrend = sessions.flatMap((session) =>
    session.items.flatMap((item) =>
      item.sets
        .filter((set) => set.completed && set.weightKg != null)
        .map((set) => ({
          date: session.startedAt.toISOString().slice(0, 10),
          exercise: item.exercise.name,
          weightKg: set.weightKg,
          reps: set.reps,
        })),
    ),
  );

  return NextResponse.json({
    empty: sessions.length === 0,
    weekly: {
      completedSessions: weeklySessions.length,
      frequency: weeklySessions.length,
      exercisesCompleted: weeklySessions.reduce((sum, session) => sum + session.items.length, 0),
      days: weeklyDays,
      consistency: weeklyDays.filter((day) => day.sessions > 0).length,
    },
    monthly: {
      completedSessions: monthlySessions.length,
      weeks: monthlyWeeks,
      frequentExercises: [...exerciseCounts.values()].sort((a, b) => b.sets - a.sets).slice(0, 8),
      loadTrend: loadTrend.slice(-40),
    },
    exerciseHistory,
    analysisHistory: analyses.map((analysis) => ({
      id: analysis.id,
      exerciseName: analysis.exerciseName,
      createdAt: analysis.createdAt,
    })),
    notes: [
      "Progress includes consistency and completed practice, not only heavier loads.",
      "Body weight and appearance are not used as success measures.",
    ],
  });
}
