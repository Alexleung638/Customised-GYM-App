import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withUser, badRequest } from "@/lib/api";
import { serializeProfile } from "@/lib/profile";
import { isMinorProfile } from "@/lib/minor";
import { toJson } from "@/lib/json";

const schema = z.object({
  displayName: z.string().min(1).max(80),
  age: z.number().int().min(13).max(100).nullable().optional(),
  ageRange: z.string().max(40).nullable().optional(),
  fitnessExperience: z.enum(["beginner", "intermediate", "advanced"]),
  exercisePreferences: z.array(z.string()).max(20),
  availableEquipment: z.array(z.string()).max(20),
  trainingDays: z.array(z.string()).max(7),
  trainingAvailability: z.string().max(400).optional(),
  limitations: z.string().max(600).optional(),
  dietaryPreferences: z.array(z.string()).max(20),
  foodAllergies: z.array(z.string()).max(20),
  accessibilityPrefs: z.array(z.string()).max(20),
  onboardingComplete: z.boolean().optional(),
});

export async function GET() {
  const { user, error } = await withUser();
  if (error || !user) return error;
  return NextResponse.json({ profile: serializeProfile(user.profile) });
}

export async function PUT(request: Request) {
  const { user, error } = await withUser();
  if (error || !user) return error;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Check the profile fields and try again.");

  const data = parsed.data;
  if (!data.age && !data.ageRange) {
    return badRequest("Enter an age or an age range.");
  }

  const isMinor = isMinorProfile({ age: data.age, ageRange: data.ageRange });
  const profile = await prisma.profile.upsert({
    where: { userId: user.id },
    update: {
      displayName: data.displayName.trim(),
      age: data.age ?? null,
      ageRange: data.ageRange ?? null,
      isMinor,
      fitnessExperience: data.fitnessExperience,
      exercisePreferences: toJson(data.exercisePreferences),
      availableEquipment: toJson(data.availableEquipment),
      trainingDays: toJson(data.trainingDays),
      trainingAvailability: data.trainingAvailability || "",
      limitations: data.limitations || "",
      dietaryPreferences: toJson(data.dietaryPreferences),
      foodAllergies: toJson(data.foodAllergies),
      accessibilityPrefs: toJson(data.accessibilityPrefs),
      onboardingComplete: data.onboardingComplete ?? true,
    },
    create: {
      userId: user.id,
      displayName: data.displayName.trim(),
      age: data.age ?? null,
      ageRange: data.ageRange ?? null,
      isMinor,
      fitnessExperience: data.fitnessExperience,
      exercisePreferences: toJson(data.exercisePreferences),
      availableEquipment: toJson(data.availableEquipment),
      trainingDays: toJson(data.trainingDays),
      trainingAvailability: data.trainingAvailability || "",
      limitations: data.limitations || "",
      dietaryPreferences: toJson(data.dietaryPreferences),
      foodAllergies: toJson(data.foodAllergies),
      accessibilityPrefs: toJson(data.accessibilityPrefs),
      onboardingComplete: data.onboardingComplete ?? true,
    },
  });

  return NextResponse.json({ profile: serializeProfile(profile) });
}
