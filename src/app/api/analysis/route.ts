import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, badRequest } from "@/lib/api";
import { parseJson } from "@/lib/json";

export async function GET() {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const analyses = await prisma.analysisResult.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { frontVideo: true, sideVideo: true },
  });
  return NextResponse.json({
    analyses: analyses.map((analysis) => ({
      id: analysis.id,
      exerciseName: analysis.exerciseName,
      exerciseKey: analysis.exerciseKey,
      status: analysis.status,
      progress: analysis.progress,
      errorMessage: analysis.errorMessage,
      createdAt: analysis.createdAt,
      frontVideoId: analysis.frontVideoId,
      sideVideoId: analysis.sideVideoId,
      result: parseJson(analysis.resultJson, null),
    })),
  });
}

export async function POST(request: Request) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const body = (await request.json().catch(() => null)) as {
    frontVideoId?: string;
    sideVideoId?: string;
    exerciseName?: string;
    exerciseKey?: string;
  } | null;
  if (!body?.frontVideoId && !body?.sideVideoId) {
    return badRequest("Upload a front-view video, a side-view video, or both.");
  }
  if (body.frontVideoId) {
    const video = await prisma.videoAsset.findFirst({ where: { id: body.frontVideoId, userId: user.id } });
    if (!video) return badRequest("Front video not found.");
  }
  if (body.sideVideoId) {
    const video = await prisma.videoAsset.findFirst({ where: { id: body.sideVideoId, userId: user.id } });
    if (!video) return badRequest("Side video not found.");
  }
  const analysis = await prisma.analysisResult.create({
    data: {
      userId: user.id,
      frontVideoId: body.frontVideoId,
      sideVideoId: body.sideVideoId,
      exerciseName: body.exerciseName || "",
      exerciseKey: body.exerciseKey || "",
      status: "pending",
    },
  });
  return NextResponse.json({ analysis });
}
