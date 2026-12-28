import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withUser, badRequest, notFound } from "@/lib/api";

const schema = z.object({
  title: z.string().min(1).max(80).optional(),
  weekday: z.string().optional(),
  status: z.enum(["planned", "completed", "skipped", "rest"]).optional(),
  feedback: z.string().max(400).optional(),
  warmup: z.string().max(400).optional(),
  recovery: z.string().max(400).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const day = await prisma.planDay.findFirst({ where: { id, plan: { userId: user.id } } });
  if (!day) return notFound("Plan day not found");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Could not update that session.");
  const updated = await prisma.planDay.update({
    where: { id },
    data: parsed.data,
    include: { exercises: { include: { exercise: true }, orderBy: { orderIndex: "asc" } } },
  });
  return NextResponse.json({ day: updated });
}
