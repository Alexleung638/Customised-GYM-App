import { parseJsonArray } from "./json";
import { isMinorProfile } from "./minor";
import type { Profile } from "@prisma/client";

export function serializeProfile(profile: Profile | null) {
  if (!profile) return null;
  return {
    displayName: profile.displayName,
    age: profile.age,
    ageRange: profile.ageRange,
    isMinor: isMinorProfile(profile),
    fitnessExperience: profile.fitnessExperience,
    exercisePreferences: parseJsonArray(profile.exercisePreferences),
    availableEquipment: parseJsonArray(profile.availableEquipment),
    trainingDays: parseJsonArray(profile.trainingDays),
    trainingAvailability: profile.trainingAvailability,
    limitations: profile.limitations,
    dietaryPreferences: parseJsonArray(profile.dietaryPreferences),
    foodAllergies: parseJsonArray(profile.foodAllergies),
    accessibilityPrefs: parseJsonArray(profile.accessibilityPrefs),
    onboardingComplete: profile.onboardingComplete,
  };
}

export type PublicProfile = NonNullable<ReturnType<typeof serializeProfile>>;
