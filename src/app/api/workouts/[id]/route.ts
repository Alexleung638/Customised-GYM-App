import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withUser, badRequest, notFound } from "@/lib/api";
import { getOwnedSession, serializeSession } from "@/lib/workouts";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const session = await getOwnedSession(user.id, id);
  if (!session) return notFound("Workout not found");
  return NextResponse.json({ session: serializeSession(session) });
}

const patchSchema = z.object({
  title: z.string().min(1).max(80).optional(),
  notes: z.string().max(500).optional(),
  status: z.enum(["in_progress", "completed"]).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const existing = await getOwnedSession(user.id, id);
  if (!existing) return notFound("Workout not found");
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Could not update that workout.");

  const session = await prisma.workoutSession.update({
    where: { id },
    data: {
      title: parsed.data.title,
      notes: parsed.data.notes,
      status: parsed.data.status,
      completedAt: parsed.data.status === "completed" ? new Date() : parsed.data.status === "in_progress" ? null : undefined,
    },
    include: {
      items: {
        orderBy: { orderIndex: "asc" },
        include: { exercise: true, sets: { orderBy: { setIndex: "asc" } } },
      },
    },
  });

  if (parsed.data.status === "completed" && existing.planDayId) {
    await prisma.planDay.updateMany({
      where: { id: existing.planDayId, plan: { userId: user.id } },
      data: { status: "completed", sessionId: existing.id },
    });
  }

  return NextResponse.json({ session: serializeSession(session) });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const existing = await getOwnedSession(user.id, id);
  if (!existing) return notFound("Workout not found");
  await prisma.workoutSession.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
