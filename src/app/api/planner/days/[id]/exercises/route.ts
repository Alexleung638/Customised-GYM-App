import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withUser, badRequest, notFound } from "@/lib/api";

const schema = z.object({
  exerciseId: z.string(),
  sets: z.number().int().min(1).max(10).default(3),
  reps: z.string().max(20).default("8-10"),
  restSec: z.number().int().min(0).max(600).default(90),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const day = await prisma.planDay.findFirst({
    where: { id, plan: { userId: user.id } },
    include: { exercises: true },
  });
  if (!day) return notFound("Plan day not found");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Choose an exercise to add.");
  const exercise = await prisma.exercise.findUnique({ where: { id: parsed.data.exerciseId } });
  if (!exercise) return badRequest("Unknown exercise.");
  const created = await prisma.planExercise.create({
    data: {
      dayId: day.id,
      exerciseId: exercise.id,
      orderIndex: day.exercises.length,
      sets: parsed.data.sets,
      reps: parsed.data.reps,
      restSec: parsed.data.restSec,
    },
    include: { exercise: true },
  });
  return NextResponse.json({ exercise: created });
}
