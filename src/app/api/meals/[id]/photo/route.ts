import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, notFound } from "@/lib/api";
import { readUpload } from "@/lib/uploads";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const meal = await prisma.mealEntry.findFirst({ where: { id, userId: user.id } });
  if (!meal?.photoPath) return notFound("Photo not found");
  const bytes = await readUpload(meal.photoPath);
  const ext = meal.photoPath.toLowerCase();
  const type = ext.endsWith(".png") ? "image/png" : ext.endsWith(".webp") ? "image/webp" : "image/jpeg";
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
