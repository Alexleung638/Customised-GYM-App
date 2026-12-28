import {
  POSE,
  REFERENCE_NOTES,
  angleDeg,
  countReps,
  mean,
  midpoint,
  reliable,
  smoothSeries,
  stdev,
  trajectoryColor,
  vis,
  type Landmark,
} from "./pose-math";
import { createPoseLandmarker, landmarksFromResult } from "./pose-client";

export type FrameSample = {
  t: number;
  landmarks: Landmark[] | null;
};

export type ViewAnalysis = {
  view: "front" | "side";
  frames: number;
  usableFrames: number;
  confidence: number;
  insufficient: boolean;
  reps: number;
  repMarkers: number[];
  durationSec: number;
  measurements: Array<{
    name: string;
    value: number | null;
    unit: string;
    timestamp: number;
    confidence: number;
    reference: string;
  }>;
  trajectory: Array<{ t: number; x: number; y: number; color: string }>;
  observations: string[];
  missingViewNotes: string[];
};

function primarySeries(samples: FrameSample[], exerciseKey: string) {
  return samples.map((sample) => {
    const lm = sample.landmarks;
    if (!lm) return null;
    if (exerciseKey === "squat" || exerciseKey === "lunge") {
      if (!reliable(lm[POSE.leftHip]) || !reliable(lm[POSE.leftKnee]) || !reliable(lm[POSE.leftAnkle])) return null;
      return angleDeg(lm[POSE.leftHip], lm[POSE.leftKnee], lm[POSE.leftAnkle]);
    }
    if (exerciseKey === "deadlift") {
      if (!reliable(lm[POSE.leftShoulder]) || !reliable(lm[POSE.leftHip]) || !reliable(lm[POSE.leftKnee])) return null;
      return angleDeg(lm[POSE.leftShoulder], lm[POSE.leftHip], lm[POSE.leftKnee]);
    }
    if (!reliable(lm[POSE.leftShoulder]) || !reliable(lm[POSE.leftElbow]) || !reliable(lm[POSE.leftWrist])) return null;
    return angleDeg(lm[POSE.leftShoulder], lm[POSE.leftElbow], lm[POSE.leftWrist]);
  });
}

function wristPath(samples: FrameSample[]) {
  return samples
    .map((sample) => {
      const lm = sample.landmarks;
      if (!lm || !reliable(lm[POSE.leftWrist]) || !reliable(lm[POSE.rightWrist])) return null;
      const mid = midpoint(lm[POSE.leftWrist], lm[POSE.rightWrist]);
      return { t: sample.t, x: mid.x, y: mid.y };
    })
    .filter((point): point is { t: number; x: number; y: number } => Boolean(point));
}

export function analyseSamples(view: "front" | "side", samples: FrameSample[], exerciseKey: string, hasOtherView: boolean): ViewAnalysis {
  const usable = samples.filter((sample) => sample.landmarks && sample.landmarks.filter((point) => vis(point) >= 0.5).length >= 8);
  const confidence = samples.length ? usable.length / samples.length : 0;
  const series = smoothSeries(primarySeries(samples, exerciseKey));
  const numeric = series.filter((value): value is number => value != null);
  const reps = countReps(series, exerciseKey === "squat" || exerciseKey === "lunge" ? { downBelow: 110, upAbove: 150 } : { downBelow: 90, upAbove: 145 });
  const path = wristPath(samples);
  const xs = path.map((point) => point.x);
  const ys = path.map((point) => point.y);
  const deviation = Math.max(stdev(xs) ?? 0, stdev(ys) ?? 0);
  const color = trajectoryColor(deviation, confidence);
  const last = usable.at(-1);
  const lm = last?.landmarks;
  const measurements: ViewAnalysis["measurements"] = [];

  if (lm && reliable(lm[POSE.leftShoulder]) && reliable(lm[POSE.leftElbow]) && reliable(lm[POSE.leftWrist])) {
    measurements.push({
      name: "Left elbow angle",
      value: angleDeg(lm[POSE.leftShoulder], lm[POSE.leftElbow], lm[POSE.leftWrist]),
      unit: "degrees",
      timestamp: last!.t,
      confidence: Math.min(vis(lm[POSE.leftShoulder]), vis(lm[POSE.leftElbow]), vis(lm[POSE.leftWrist])),
      reference: "Educational comparison only. Individual range varies.",
    });
  }
  if (lm && reliable(lm[POSE.rightShoulder]) && reliable(lm[POSE.rightElbow]) && reliable(lm[POSE.rightWrist])) {
    measurements.push({
      name: "Right elbow angle",
      value: angleDeg(lm[POSE.rightShoulder], lm[POSE.rightElbow], lm[POSE.rightWrist]),
      unit: "degrees",
      timestamp: last!.t,
      confidence: Math.min(vis(lm[POSE.rightShoulder]), vis(lm[POSE.rightElbow]), vis(lm[POSE.rightWrist])),
      reference: "Educational comparison only. Individual range varies.",
    });
  }
  if (lm && reliable(lm[POSE.leftHip]) && reliable(lm[POSE.leftKnee]) && reliable(lm[POSE.leftAnkle])) {
    measurements.push({
      name: "Left knee angle",
      value: angleDeg(lm[POSE.leftHip], lm[POSE.leftKnee], lm[POSE.leftAnkle]),
      unit: "degrees",
      timestamp: last!.t,
      confidence: Math.min(vis(lm[POSE.leftHip]), vis(lm[POSE.leftKnee]), vis(lm[POSE.leftAnkle])),
      reference: "Shown only when landmarks are reliable.",
    });
  }
  if (view === "front" && lm && reliable(lm[POSE.leftWrist]) && reliable(lm[POSE.rightWrist])) {
    measurements.push({
      name: "Left/right wrist height difference",
      value: Math.abs(lm[POSE.leftWrist].y - lm[POSE.rightWrist].y),
      unit: "normalised image units",
      timestamp: last!.t,
      confidence: Math.min(vis(lm[POSE.leftWrist]), vis(lm[POSE.rightWrist])),
      reference: "Smaller values mean the wrists were closer in height in this frame.",
    });
  }

  const observations: string[] = [];
  if (confidence < 0.45) {
    observations.push("The video is insufficient for confident tracking. Keep the full body in frame, with stable lighting and limited camera motion.");
  } else {
    observations.push(`Pose tracking was usable on ${usable.length} of ${samples.length} sampled frames.`);
  }
  if (numeric.length) {
    observations.push(`Primary joint angle ranged from ${Math.round(Math.min(...numeric))}° to ${Math.round(Math.max(...numeric))}° in this view.`);
  }
  if (reps.reps) {
    observations.push(`About ${reps.reps} repetition${reps.reps === 1 ? "" : "s"} were detected from the joint-angle cycle. This is an estimate.`);
  } else if (confidence >= 0.45) {
    observations.push("A clear repetition cycle was not detected. The movement may be partial, occluded, or outside the expected pattern.");
  }
  if (view === "front" && lm && reliable(lm[POSE.leftShoulder]) && reliable(lm[POSE.rightShoulder])) {
    const tilt = Math.abs(lm[POSE.leftShoulder].y - lm[POSE.rightShoulder].y);
    observations.push(tilt > 0.05 ? "Shoulder height differed in the last reliable frame." : "Shoulder height looked relatively even in the last reliable frame.");
  }
  observations.push("These notes are educational. They are not a diagnosis and do not claim injury risk.");
  observations.push("Speed is reported as repetition timing and relative consistency. Metres per second and watts are not calculated because the video is not spatially calibrated.");

  const notes = REFERENCE_NOTES[exerciseKey];
  const missingViewNotes = [];
  if (!hasOtherView && notes) {
    missingViewNotes.push(view === "front" ? notes.viewNotes.front : notes.viewNotes.side);
  }

  return {
    view,
    frames: samples.length,
    usableFrames: usable.length,
    confidence,
    insufficient: confidence < 0.45,
    reps: reps.reps,
    repMarkers: reps.markers,
    durationSec: samples.length ? samples[samples.length - 1].t : 0,
    measurements: measurements.filter((item) => item.value != null),
    trajectory: path.map((point) => ({ ...point, color: color === "green" ? "#5ee0a0" : color === "yellow" ? "#f5c451" : "#ff6b7a" })),
    observations,
    missingViewNotes,
  };
}

export async function sampleVideo(
  video: HTMLVideoElement,
  onProgress: (progress: number) => void,
): Promise<FrameSample[]> {
  if (video.readyState < 1) {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not load video metadata"));
    });
  }
  const landmarker = await createPoseLandmarker("VIDEO");
  const duration = video.duration;
  if (!Number.isFinite(duration) || duration <= 0) throw new Error("Could not read video duration");
  const step = duration > 20 ? 0.25 : 0.15;
  const samples: FrameSample[] = [];
  let timestamp = 0;
  try {
    for (let t = 0; t < duration; t += step) {
      await seek(video, t);
      timestamp += Math.max(1, Math.round(step * 1000));
      const result = landmarker.detectForVideo(video, timestamp);
      samples.push({ t, landmarks: landmarksFromResult(result) });
      onProgress(Math.min(99, Math.round((t / duration) * 100)));
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  } finally {
    landmarker.close();
  }
  return samples;
}

function seek(video: HTMLVideoElement, time: number) {
  return new Promise<void>((resolve, reject) => {
    const onSeeked = () => {
      video.removeEventListener("seeked", onSeeked);
      resolve();
    };
    video.addEventListener("seeked", onSeeked);
    video.onerror = () => reject(new Error("Video playback failed"));
    video.currentTime = Math.min(time, Math.max(0, video.duration - 0.05));
  });
}

export function summariseAnalysis(front: ViewAnalysis | null, side: ViewAnalysis | null, exerciseKey: string) {
  const confidence = mean([front?.confidence, side?.confidence].filter((value): value is number => value != null)) ?? 0;
  return {
    headline: confidence < 0.45 ? "Video quality was too low for confident measurements." : "Movement estimates from pose tracking.",
    exerciseKey,
    reference: REFERENCE_NOTES[exerciseKey] || null,
    front,
    side,
    confidence,
    labels: {
      estimates: true,
      calibratedSpeed: false,
      diagnosis: false,
      overallScore: null,
    },
    assumptions: [
      "Landmarks come from MediaPipe Pose Landmarker in the browser.",
      "Angles are 2D image-plane estimates.",
      "No metres-per-second or watt values are produced without calibration, mass, and force data.",
      "Trajectory colours describe consistency and tracking confidence, not injury risk.",
    ],
  };
}
