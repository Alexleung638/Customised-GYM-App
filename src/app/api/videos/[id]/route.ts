import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, notFound } from "@/lib/api";
import { deleteUpload, readUpload } from "@/lib/uploads";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const video = await prisma.videoAsset.findFirst({ where: { id, userId: user.id } });
  if (!video) return notFound("Video not found");
  const bytes = await readUpload(video.storedPath);
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": video.mimeType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const video = await prisma.videoAsset.findFirst({ where: { id, userId: user.id } });
  if (!video) return notFound("Video not found");
  await deleteUpload(video.storedPath);
  await prisma.videoAsset.delete({ where: { id: video.id } });
  return NextResponse.json({ ok: true });
}
