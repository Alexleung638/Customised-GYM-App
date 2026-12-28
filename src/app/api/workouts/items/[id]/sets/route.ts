import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, notFound } from "@/lib/api";
import { getOwnedSession, serializeSession } from "@/lib/workouts";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const item = await prisma.workoutItem.findFirst({
    where: { id, session: { userId: user.id } },
    include: { sets: true },
  });
  if (!item) return notFound("Exercise entry not found");
  await prisma.workoutSet.create({
    data: {
      itemId: item.id,
      setIndex: item.sets.length + 1,
    },
  });
  const session = await getOwnedSession(user.id, item.sessionId);
  return NextResponse.json({ session: serializeSession(session!) });
}
