import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, badRequest } from "@/lib/api";
import { assertVideo, saveUpload } from "@/lib/uploads";

export async function GET() {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const videos = await prisma.videoAsset.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({
    videos: videos.map((video) => ({
      id: video.id,
      originalName: video.originalName,
      mimeType: video.mimeType,
      sizeBytes: video.sizeBytes,
      view: video.view,
      createdAt: video.createdAt,
    })),
  });
}

export async function POST(request: Request) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const form = await request.formData();
  const file = form.get("video");
  const view = String(form.get("view") || "");
  if (!(file instanceof File)) return badRequest("Upload a video file.");
  if (view !== "front" && view !== "side") return badRequest("Mark the video as front or side view.");
  try {
    assertVideo(file);
  } catch (err) {
    return badRequest(err instanceof Error ? err.message : "Invalid video");
  }
  const saved = await saveUpload(user.id, file, "videos");
  const video = await prisma.videoAsset.create({
    data: {
      userId: user.id,
      originalName: file.name,
      storedPath: saved.storedPath,
      mimeType: file.type || "video/mp4",
      sizeBytes: saved.sizeBytes,
      view,
    },
  });
  return NextResponse.json({
    video: {
      id: video.id,
      originalName: video.originalName,
      view: video.view,
      mimeType: video.mimeType,
    },
  });
}
