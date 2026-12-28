import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, badRequest, notFound } from "@/lib/api";
import { parseJson } from "@/lib/json";
import { deleteUpload } from "@/lib/uploads";

async function ownedMeal(userId: string, id: string) {
  return prisma.mealEntry.findFirst({
    where: { id, userId },
    include: { components: true },
  });
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const meal = await ownedMeal(user.id, id);
  if (!meal) return notFound("Meal not found");
  return NextResponse.json({
    meal: {
      ...meal,
      identification: parseJson(meal.identificationJson, null),
      components: meal.components.map((component) => ({
        ...component,
        nutrition: parseJson(component.nutritionJson, null),
      })),
    },
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const meal = await ownedMeal(user.id, id);
  if (!meal) return notFound("Meal not found");
  const body = (await request.json().catch(() => null)) as {
    title?: string;
    notes?: string;
    confirmed?: boolean;
    components?: Array<{
      name: string;
      identifiedName?: string;
      identificationConf?: number | null;
      portionGrams: number;
      portionSource?: string;
      fdcId?: number | null;
      fdcDescription?: string;
      nutrition?: unknown;
      nutritionSource?: string;
      userConfirmed?: boolean;
    }>;
  } | null;
  if (!body) return badRequest("Could not update that meal.");

  if (body.components) {
    await prisma.mealComponent.deleteMany({ where: { mealId: meal.id } });
  }

  const updated = await prisma.mealEntry.update({
    where: { id: meal.id },
    data: {
      title: body.title ?? meal.title,
      notes: body.notes ?? meal.notes,
      confirmed: body.confirmed ?? meal.confirmed,
      components: body.components
        ? {
            create: body.components.map((component) => ({
              name: component.name,
              identifiedName: component.identifiedName || "",
              identificationConf: component.identificationConf ?? null,
              portionGrams: component.portionGrams,
              portionSource: component.portionSource || "user",
              fdcId: component.fdcId ?? null,
              fdcDescription: component.fdcDescription || "",
              nutritionJson: component.nutrition ? JSON.stringify(component.nutrition) : "",
              nutritionSource: component.nutritionSource || "",
              userConfirmed: Boolean(component.userConfirmed),
            })),
          }
        : undefined,
    },
    include: { components: true },
  });
  return NextResponse.json({ meal: updated });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const { id } = await params;
  const meal = await ownedMeal(user.id, id);
  if (!meal) return notFound("Meal not found");
  await deleteUpload(meal.photoPath);
  await prisma.mealEntry.delete({ where: { id: meal.id } });
  return NextResponse.json({ ok: true });
}
