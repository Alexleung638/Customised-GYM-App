export type Landmark = {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
};

export const POSE = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

export function vis(point?: Landmark) {
  return point?.visibility ?? 0;
}

export function reliable(point?: Landmark, min = 0.5) {
  return Boolean(point) && vis(point) >= min;
}

export function angleDeg(a: Landmark, b: Landmark, c: Landmark) {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const dot = ab.x * cb.x + ab.y * cb.y;
  const mag = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y);
  if (!mag) return null;
  const cos = Math.min(1, Math.max(-1, dot / mag));
  return (Math.acos(cos) * 180) / Math.PI;
}

export function midpoint(a: Landmark, b: Landmark): Landmark {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    visibility: Math.min(vis(a), vis(b)),
  };
}

export function smoothSeries(values: Array<number | null>, window = 5) {
  return values.map((_, index) => {
    const slice = values
      .slice(Math.max(0, index - window + 1), index + 1)
      .filter((value): value is number => value != null);
    if (!slice.length) return null;
    return slice.reduce((sum, value) => sum + value, 0) / slice.length;
  });
}

export function countReps(series: Array<number | null>, options?: { downBelow?: number; upAbove?: number }) {
  const downBelow = options?.downBelow ?? 100;
  const upAbove = options?.upAbove ?? 150;
  let reps = 0;
  let phase: "up" | "down" = "up";
  const markers: number[] = [];
  series.forEach((value, index) => {
    if (value == null) return;
    if (phase === "up" && value < downBelow) phase = "down";
    if (phase === "down" && value > upAbove) {
      phase = "up";
      reps += 1;
      markers.push(index);
    }
  });
  return { reps, markers };
}

export function mean(values: number[]) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function stdev(values: number[]) {
  const avg = mean(values);
  if (avg == null || values.length < 2) return null;
  const variance = values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function trajectoryColor(deviation: number, confidence: number) {
  if (confidence < 0.5) return "red" as const;
  if (deviation < 0.04) return "green" as const;
  if (deviation < 0.09) return "yellow" as const;
  return "red" as const;
}

export const REFERENCE_NOTES: Record<
  string,
  { title: string; viewNotes: { front: string; side: string }; measures: string[] }
> = {
  "shoulder-press": {
    title: "Shoulder press educational reference",
    viewNotes: {
      front: "Front view is used for left/right arm height, elbow path, and shoulder level. Side view is needed for trunk lean and bar or dumbbell path in the sagittal plane.",
      side: "Side view is used for elbow angle through the press and trunk position. Front view is needed for symmetry.",
    },
    measures: ["elbow angle", "left/right wrist height difference", "shoulder alignment"],
  },
  squat: {
    title: "Squat educational reference",
    viewNotes: {
      front: "Front view is used for knee tracking and left/right symmetry. Side view is needed for depth and hip-knee timing.",
      side: "Side view is used for hip and knee angles and torso inclination. Front view is needed for knee cave and symmetry.",
    },
    measures: ["knee angle", "hip angle", "left/right knee symmetry"],
  },
  deadlift: {
    title: "Deadlift educational reference",
    viewNotes: {
      front: "Front view is used for bar or hip symmetry. Side view is needed for hip hinge and spine position.",
      side: "Side view is used for hip and knee angles during the hinge. Front view is needed for lateral shift.",
    },
    measures: ["hip angle", "knee angle", "shoulder-hip relationship"],
  },
  "bench-press": {
    title: "Bench press educational reference",
    viewNotes: {
      front: "Front view is used for left/right elbow and wrist path. Side view is needed for bar path and elbow angle.",
      side: "Side view is used for elbow angle and press path. Front view is needed for symmetry.",
    },
    measures: ["elbow angle", "left/right wrist height"],
  },
  curl: {
    title: "Curl educational reference",
    viewNotes: {
      front: "Front view is used for elbow drift and symmetry.",
      side: "Side view is used for elbow angle and shoulder swing.",
    },
    measures: ["elbow angle", "shoulder movement"],
  },
  "lateral-raise": {
    title: "Lateral raise educational reference",
    viewNotes: {
      front: "Front view is the primary view for arm height and symmetry.",
      side: "Side view helps show swing and torso lean.",
    },
    measures: ["wrist height", "left/right symmetry"],
  },
  lunge: {
    title: "Lunge educational reference",
    viewNotes: {
      front: "Front view is used for knee tracking and hip level.",
      side: "Side view is used for front-knee angle and torso position.",
    },
    measures: ["front knee angle", "hip level"],
  },
  row: {
    title: "Row educational reference",
    viewNotes: {
      front: "Front view is used for elbow path symmetry.",
      side: "Side view is used for torso angle and pull path.",
    },
    measures: ["elbow angle", "torso angle"],
  },
  "push-up": {
    title: "Push-up educational reference",
    viewNotes: {
      front: "Front view is used for elbow flare and symmetry.",
      side: "Side view is used for body line and elbow angle.",
    },
    measures: ["elbow angle", "hip line"],
  },
};
