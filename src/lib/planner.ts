import type { Exercise, Profile } from "@prisma/client";
import { parseJsonArray } from "./json";
import { isMinorProfile, MINOR_TRAINING_NOTICE } from "./minor";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

type HistoryHint = {
  recentExerciseSlugs: string[];
  completedLast14Days: number;
};

function pickDays(profile: Profile) {
  const selected = parseJsonArray(profile.trainingDays);
  if (selected.length) return selected.filter((day) => WEEKDAYS.includes(day));
  if (profile.fitnessExperience === "advanced") return ["Monday", "Tuesday", "Thursday", "Friday"];
  if (profile.fitnessExperience === "intermediate") return ["Monday", "Wednesday", "Friday"];
  return ["Monday", "Wednesday", "Friday"];
}

function equipmentOk(exercise: Exercise, available: string[]) {
  if (!available.length) return true;
  if (exercise.equipment === "bodyweight") return true;
  return available.includes(exercise.equipment) || available.includes("full-gym");
}

function matchesPrefs(exercise: Exercise, prefs: string[]) {
  if (!prefs.length) return true;
  return prefs.some((pref) =>
    [exercise.category, exercise.muscleGroup, exercise.name.toLowerCase()].some((value) =>
      value.toLowerCase().includes(pref.toLowerCase()),
    ),
  );
}

function volumeFor(profile: Profile) {
  const minor = isMinorProfile(profile);
  if (minor) return { sets: 2, reps: "8-10", restSec: 90 };
  if (profile.fitnessExperience === "advanced") return { sets: 4, reps: "6-8", restSec: 120 };
  if (profile.fitnessExperience === "intermediate") return { sets: 3, reps: "8-10", restSec: 90 };
  return { sets: 3, reps: "8-12", restSec: 90 };
}

function splitFor(dayCount: number) {
  if (dayCount <= 2) return ["full-body", "full-body"];
  if (dayCount === 3) return ["full-body", "full-body", "full-body"];
  if (dayCount === 4) return ["upper", "lower", "upper", "lower"];
  return ["push", "pull", "legs", "upper", "lower", "full-body"].slice(0, dayCount);
}

function focusMuscles(focus: string) {
  if (focus === "upper" || focus === "push") return ["chest", "shoulders", "arms", "back"];
  if (focus === "pull") return ["back", "arms", "shoulders"];
  if (focus === "lower" || focus === "legs") return ["legs", "posterior", "core"];
  return ["legs", "chest", "back", "shoulders", "core", "posterior"];
}

export function generateWeeklyPlan(options: {
  profile: Profile;
  exercises: Exercise[];
  history: HistoryHint;
}) {
  const { profile, exercises, history } = options;
  const days = pickDays(profile);
  const equipment = parseJsonArray(profile.availableEquipment);
  const prefs = parseJsonArray(profile.exercisePreferences);
  const volume = volumeFor(profile);
  const focuses = splitFor(days.length);
  const limitations = (profile.limitations || "").toLowerCase();
  const minor = isMinorProfile(profile);

  const pool = exercises.filter((exercise) => {
    if (exercise.category === "conditioning" && profile.fitnessExperience === "beginner") return true;
    if (!equipmentOk(exercise, equipment)) return false;
    if (limitations.includes("knee") && ["barbell-back-squat", "forward-lunge", "walking-lunge"].includes(exercise.slug)) {
      return false;
    }
    if (limitations.includes("shoulder") && ["overhead-press", "dumbbell-shoulder-press", "lateral-raise"].includes(exercise.slug)) {
      return false;
    }
    if (limitations.includes("back") && ["conventional-deadlift", "barbell-row"].includes(exercise.slug)) {
      return false;
    }
    return true;
  });

  const preferred = pool.filter((exercise) => matchesPrefs(exercise, prefs));
  const sourcePool = preferred.length >= 8 ? preferred : pool;

  const planDays = WEEKDAYS.map((weekday, dayIndex) => {
    const trainIndex = days.indexOf(weekday);
    if (trainIndex === -1) {
      return {
        dayIndex,
        weekday,
        title: "Recovery",
        focus: "recovery",
        warmup: "Easy walk or mobility for 8-10 minutes if you feel like moving.",
        recovery: "Sleep, hydration, and easy daily movement. No extra session is required.",
        status: "rest",
        exercises: [] as Array<{
          exerciseId: string;
          orderIndex: number;
          sets: number;
          reps: string;
          restSec: number;
          notes: string;
        }>,
      };
    }

    const focus = focuses[trainIndex] || "full-body";
    const muscles = focusMuscles(focus);
    const chosen: Exercise[] = [];
    for (const muscle of muscles) {
      const match = sourcePool.find(
        (exercise) =>
          exercise.muscleGroup === muscle &&
          exercise.category === "strength" &&
          !chosen.some((item) => item.id === exercise.id),
      );
      if (match) chosen.push(match);
      if (chosen.length >= (minor ? 4 : profile.fitnessExperience === "beginner" ? 5 : 6)) break;
    }
    if (chosen.length < 3) {
      for (const exercise of sourcePool) {
        if (exercise.category !== "strength") continue;
        if (!chosen.some((item) => item.id === exercise.id)) chosen.push(exercise);
        if (chosen.length >= 4) break;
      }
    }

    const recentlyUsed = new Set(history.recentExerciseSlugs);
    const ordered = [...chosen].sort((a, b) => Number(recentlyUsed.has(a.slug)) - Number(recentlyUsed.has(b.slug)));

    return {
      dayIndex,
      weekday,
      title: `${focus.replace("-", " ")} session`,
      focus,
      warmup: "5 minutes easy cardio, then cat-cow, world's greatest stretch, and one light practice set of the first lift.",
      recovery: minor
        ? "Keep the session comfortable. Stop if anything feels sharp. A qualified adult should supervise new lifts."
        : "Leave 1-2 reps in reserve. Do not add load just because every rep was completed.",
      status: "planned",
      exercises: ordered.map((exercise, orderIndex) => ({
        exerciseId: exercise.id,
        orderIndex,
        sets: exercise.isCompound ? volume.sets : Math.max(2, volume.sets - 1),
        reps: volume.reps,
        restSec: volume.restSec,
        notes: history.recentExerciseSlugs.includes(exercise.slug)
          ? "You trained this recently. Repeat a familiar load unless you and a coach decide otherwise."
          : "Choose a load you can control with clean technique.",
      })),
    };
  });

  const notes = [
    `Generated from your profile, equipment, training days, and recent history (${history.completedLast14Days} sessions in the last 14 days).`,
    "This is a practical schedule, not a medical programme. Intensity is not increased automatically.",
    minor ? MINOR_TRAINING_NOTICE : "Progress can mean consistency, skill, and comfort, not only heavier weights.",
  ].join(" ");

  return {
    title: "This week's training plan",
    source: "rules",
    notes,
    days: planDays,
  };
}
