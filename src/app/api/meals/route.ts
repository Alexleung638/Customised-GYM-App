import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withUser, badRequest } from "@/lib/api";
import { parseJson } from "@/lib/json";
import { saveUpload, assertImage } from "@/lib/uploads";

export async function GET() {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const meals = await prisma.mealEntry.findMany({
    where: { userId: user.id },
    orderBy: { eatenAt: "desc" },
    include: { components: true },
  });
  return NextResponse.json({
    meals: meals.map((meal) => ({
      ...meal,
      identification: parseJson(meal.identificationJson, null),
      components: meal.components.map((component) => ({
        ...component,
        nutrition: parseJson(component.nutritionJson, null),
      })),
    })),
  });
}

export async function POST(request: Request) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const title = String(form.get("title") || "Meal");
    const photo = form.get("photo");
    let photoPath: string | undefined;
    if (photo instanceof File && photo.size) {
      try {
        assertImage(photo);
        photoPath = (await saveUpload(user.id, photo, "meals")).storedPath;
      } catch (err) {
        return badRequest(err instanceof Error ? err.message : "Invalid photo");
      }
    }
    const meal = await prisma.mealEntry.create({
      data: { userId: user.id, title, photoPath },
      include: { components: true },
    });
    return NextResponse.json({ meal });
  }

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    notes?: string;
    confirmed?: boolean;
    identification?: unknown;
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

  if (!body?.title) return badRequest("Give the meal a name.");
  const meal = await prisma.mealEntry.create({
    data: {
      userId: user.id,
      title: body.title,
      notes: body.notes || "",
      confirmed: Boolean(body.confirmed),
      identificationJson: body.identification ? JSON.stringify(body.identification) : "",
      components: {
        create: (body.components || []).map((component) => ({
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
      },
    },
    include: { components: true },
  });
  return NextResponse.json({ meal });
}
