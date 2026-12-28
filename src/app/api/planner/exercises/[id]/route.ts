import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withUser, badRequest, notFound } from "@/lib/api";

const schema = z.object({
  exerciseId: z.string().optional(),
  sets: z.number().int().min(1).max(10).optional(),
  reps: z.string().max(20).optional(),
  restSec: z.number().int().min(0).max(600).optional(),
  notes: z.string().max(300).optional(),
  dayId: z.string().optional(),
  orderIndex: z.number().int().min(0).max(30).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const item = await prisma.planExercise.findFirst({
    where: { id, day: { plan: { userId: user.id } } },
  });
  if (!item) return notFound("Plan exercise not found");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Could not update that exercise.");
  if (parsed.data.exerciseId) {
    const exercise = await prisma.exercise.findUnique({ where: { id: parsed.data.exerciseId } });
    if (!exercise) return badRequest("Unknown replacement exercise.");
  }
  if (parsed.data.dayId) {
    const day = await prisma.planDay.findFirst({ where: { id: parsed.data.dayId, plan: { userId: user.id } } });
    if (!day) return badRequest("You can only move exercises within your own plan.");
  }
  const updated = await prisma.planExercise.update({
    where: { id },
    data: parsed.data,
    include: { exercise: true },
  });
  return NextResponse.json({ exercise: updated });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const item = await prisma.planExercise.findFirst({
    where: { id, day: { plan: { userId: user.id } } },
  });
  if (!item) return notFound("Plan exercise not found");
  await prisma.planExercise.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
