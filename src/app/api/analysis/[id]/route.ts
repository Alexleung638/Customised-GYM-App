import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, badRequest, notFound } from "@/lib/api";
import { parseJson } from "@/lib/json";

async function owned(userId: string, id: string) {
  return prisma.analysisResult.findFirst({
    where: { id, userId },
    include: { frontVideo: true, sideVideo: true },
  });
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const analysis = await owned(user.id, id);
  if (!analysis) return notFound("Analysis not found");
  return NextResponse.json({
    analysis: {
      ...analysis,
      identification: parseJson(analysis.identificationJson, null),
      result: parseJson(analysis.resultJson, null),
    },
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const analysis = await owned(user.id, id);
  if (!analysis) return notFound("Analysis not found");
  const body = (await request.json().catch(() => null)) as {
    exerciseName?: string;
    exerciseKey?: string;
    status?: string;
    progress?: number;
    errorMessage?: string;
    identification?: unknown;
    result?: unknown;
  } | null;
  if (!body) return badRequest("Could not update analysis.");
  const updated = await prisma.analysisResult.update({
    where: { id },
    data: {
      exerciseName: body.exerciseName ?? analysis.exerciseName,
      exerciseKey: body.exerciseKey ?? analysis.exerciseKey,
      status: body.status ?? analysis.status,
      progress: body.progress ?? analysis.progress,
      errorMessage: body.errorMessage ?? analysis.errorMessage,
      identificationJson: body.identification === undefined ? analysis.identificationJson : JSON.stringify(body.identification),
      resultJson: body.result === undefined ? analysis.resultJson : body.result ? JSON.stringify(body.result) : "",
    },
  });
  return NextResponse.json({ analysis: updated });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const analysis = await owned(user.id, id);
  if (!analysis) return notFound("Analysis not found");
  await prisma.analysisResult.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
