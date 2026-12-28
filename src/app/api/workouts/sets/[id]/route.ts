import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withUser, badRequest, notFound } from "@/lib/api";
import { getOwnedSession, serializeSession } from "@/lib/workouts";

async function ownedSet(userId: string, setId: string) {
  return prisma.workoutSet.findFirst({
    where: { id: setId, item: { session: { userId } } },
    include: { item: true },
  });
}

const schema = z.object({
  reps: z.number().int().min(0).max(200).nullable().optional(),
  weightKg: z.number().min(0).max(500).nullable().optional(),
  resistance: z.string().max(40).optional(),
  restSec: z.number().int().min(0).max(600).nullable().optional(),
  completed: z.boolean().optional(),
  notes: z.string().max(200).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const set = await ownedSet(user.id, id);
  if (!set) return notFound("Set not found");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Check the set values.");
  await prisma.workoutSet.update({ where: { id }, data: parsed.data });
  const session = await getOwnedSession(user.id, set.item.sessionId);
  return NextResponse.json({ session: serializeSession(session!) });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const set = await ownedSet(user.id, id);
  if (!set) return notFound("Set not found");
  await prisma.workoutSet.delete({ where: { id } });
  const remaining = await prisma.workoutSet.findMany({
    where: { itemId: set.itemId },
    orderBy: { setIndex: "asc" },
  });
  await Promise.all(
    remaining.map((row, index) =>
      prisma.workoutSet.update({ where: { id: row.id }, data: { setIndex: index + 1 } }),
    ),
  );
  const session = await getOwnedSession(user.id, set.item.sessionId);
  return NextResponse.json({ session: serializeSession(session!) });
}
