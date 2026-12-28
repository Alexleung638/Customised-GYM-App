import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withUser, badRequest } from "@/lib/api";
import { serializeSession } from "@/lib/workouts";

export async function GET() {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const sessions = await prisma.workoutSession.findMany({
    where: { userId: user.id },
    orderBy: { startedAt: "desc" },
    include: {
      items: {
        orderBy: { orderIndex: "asc" },
        include: { exercise: true, sets: { orderBy: { setIndex: "asc" } } },
      },
    },
  });
  return NextResponse.json({ sessions: sessions.map(serializeSession) });
}

const createSchema = z.object({
  title: z.string().min(1).max(80).optional(),
  notes: z.string().max(500).optional(),
  planDayId: z.string().optional(),
});

export async function POST(request: Request) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const parsed = createSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return badRequest("Could not start that workout.");

  if (parsed.data.planDayId) {
    const day = await prisma.planDay.findFirst({
      where: { id: parsed.data.planDayId, plan: { userId: user.id } },
    });
    if (!day) return badRequest("That planned session is not yours.");
  }

  const session = await prisma.workoutSession.create({
    data: {
      userId: user.id,
      title: parsed.data.title?.trim() || "Workout",
      notes: parsed.data.notes || "",
      planDayId: parsed.data.planDayId,
    },
    include: {
      items: { include: { exercise: true, sets: true } },
    },
  });
  return NextResponse.json({ session: serializeSession(session) });
}
