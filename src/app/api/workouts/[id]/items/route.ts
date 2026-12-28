import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withUser, badRequest, notFound } from "@/lib/api";
import { getOwnedSession, serializeSession } from "@/lib/workouts";

const schema = z.object({
  exerciseId: z.string().min(1),
  restSec: z.number().int().min(0).max(600).optional(),
  notes: z.string().max(300).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const session = await getOwnedSession(user.id, id);
  if (!session) return notFound("Workout not found");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Choose an exercise to add.");
  const exercise = await prisma.exercise.findUnique({ where: { id: parsed.data.exerciseId } });
  if (!exercise) return badRequest("Unknown exercise.");

  await prisma.workoutItem.create({
    data: {
      sessionId: session.id,
      exerciseId: exercise.id,
      orderIndex: session.items.length,
      restSec: parsed.data.restSec ?? 90,
      notes: parsed.data.notes || "",
      sets: {
        create: [{ setIndex: 1, completed: false }],
      },
    },
  });

  const updated = await getOwnedSession(user.id, id);
  return NextResponse.json({ session: serializeSession(updated!) });
}
