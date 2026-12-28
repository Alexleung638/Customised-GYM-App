import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withUser, badRequest, notFound } from "@/lib/api";
import { getOwnedSession, serializeSession } from "@/lib/workouts";

async function ownedItem(userId: string, itemId: string) {
  return prisma.workoutItem.findFirst({
    where: { id: itemId, session: { userId } },
    include: { session: true },
  });
}

const patchSchema = z.object({
  notes: z.string().max(300).optional(),
  restSec: z.number().int().min(0).max(600).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const item = await ownedItem(user.id, id);
  if (!item) return notFound("Exercise entry not found");
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Could not update that exercise.");
  await prisma.workoutItem.update({
    where: { id },
    data: parsed.data,
  });
  const session = await getOwnedSession(user.id, item.sessionId);
  return NextResponse.json({ session: serializeSession(session!) });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const item = await ownedItem(user.id, id);
  if (!item) return notFound("Exercise entry not found");
  await prisma.workoutItem.delete({ where: { id } });
  const session = await getOwnedSession(user.id, item.sessionId);
  return NextResponse.json({ session: serializeSession(session!) });
}
