import { prisma } from "./db";
import { parseJsonArray } from "./json";

export async function getOwnedSession(userId: string, sessionId: string) {
  return prisma.workoutSession.findFirst({
    where: { id: sessionId, userId },
    include: {
      items: {
        orderBy: { orderIndex: "asc" },
        include: {
          exercise: true,
          sets: { orderBy: { setIndex: "asc" } },
        },
      },
    },
  });
}

export function serializeSession(
  session: NonNullable<Awaited<ReturnType<typeof getOwnedSession>>>,
) {
  return {
    id: session.id,
    title: session.title,
    notes: session.notes,
    status: session.status,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    planDayId: session.planDayId,
    items: session.items.map((item) => ({
      id: item.id,
      orderIndex: item.orderIndex,
      notes: item.notes,
      restSec: item.restSec,
      exercise: {
        id: item.exercise.id,
        slug: item.exercise.slug,
        name: item.exercise.name,
        muscleGroup: item.exercise.muscleGroup,
        equipment: item.exercise.equipment,
        cues: parseJsonArray(item.exercise.cues),
      },
      sets: item.sets.map((set) => ({
        id: set.id,
        setIndex: set.setIndex,
        reps: set.reps,
        weightKg: set.weightKg,
        resistance: set.resistance,
        restSec: set.restSec,
        completed: set.completed,
        notes: set.notes,
      })),
    })),
  };
}
