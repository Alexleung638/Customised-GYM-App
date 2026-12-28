import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser } from "@/lib/api";
import { parseJsonArray } from "@/lib/json";

export async function GET(request: Request) {
  const { error } = await withUser();
  if (error) return error;
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() || "";
  const muscle = searchParams.get("muscle") || "";
  const category = searchParams.get("category") || "";
  const equipment = searchParams.get("equipment") || "";

  const exercises = await prisma.exercise.findMany({
    orderBy: { name: "asc" },
  });

  const filtered = exercises.filter((exercise) => {
    if (q && !`${exercise.name} ${exercise.muscleGroup} ${exercise.equipment}`.toLowerCase().includes(q)) return false;
    if (muscle && exercise.muscleGroup !== muscle) return false;
    if (category && exercise.category !== category) return false;
    if (equipment && exercise.equipment !== equipment) return false;
    return true;
  });

  return NextResponse.json({
    exercises: filtered.map((exercise) => ({
      ...exercise,
      cues: parseJsonArray(exercise.cues),
    })),
  });
}
