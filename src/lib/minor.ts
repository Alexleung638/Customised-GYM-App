export function isMinorProfile(input: {
  age?: number | null;
  ageRange?: string | null;
  isMinor?: boolean | null;
}): boolean {
  if (input.isMinor) return true;
  if (typeof input.age === "number" && input.age < 18) return true;
  const range = (input.ageRange || "").toLowerCase();
  return (
    range.includes("under 18") ||
    range.includes("under-18") ||
    range === "13-17" ||
    range === "under18"
  );
}

export const MINOR_NUTRITION_NOTICE =
  "Because this account is for a minor, calorie-deficit targets, weight-loss plans, and restrictive meal plans are turned off. Focus on balanced meals, regular eating, and support from a qualified adult or professional.";

export const MINOR_TRAINING_NOTICE =
  "Training for minors stays age-appropriate: moderate volume, supervision, and no aggressive load jumps or programmes based on weight-loss goals.";
