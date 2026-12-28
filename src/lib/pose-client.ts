import { FilesetResolver, PoseLandmarker, type PoseLandmarkerResult } from "@mediapipe/tasks-vision";
import type { Landmark } from "./pose-math";

const WASM_ROOT = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const MODEL_PATH =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let visionPromise: ReturnType<typeof FilesetResolver.forVisionTasks> | null = null;

async function getVision() {
  if (!visionPromise) visionPromise = FilesetResolver.forVisionTasks(WASM_ROOT);
  return visionPromise;
}

export async function createPoseLandmarker(runningMode: "IMAGE" | "VIDEO") {
  const vision = await getVision();
  try {
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate: "GPU" },
      runningMode,
      numPoses: 1,
    });
  } catch {
    return PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate: "CPU" },
      runningMode,
      numPoses: 1,
    });
  }
}

export function landmarksFromResult(result: PoseLandmarkerResult): Landmark[] | null {
  const pose = result.landmarks?.[0];
  if (!pose) return null;
  return pose.map((point) => ({
    x: point.x,
    y: point.y,
    z: point.z,
    visibility: point.visibility,
  }));
}

export const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28],
];

export function drawPose(
  ctx: CanvasRenderingContext2D,
  landmarks: Landmark[],
  width: number,
  height: number,
  trajectory?: Array<{ x: number; y: number; color: string }>,
) {
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(200,245,66,0.9)";
  for (const [a, b] of POSE_CONNECTIONS) {
    const pa = landmarks[a];
    const pb = landmarks[b];
    if (!pa || !pb || (pa.visibility ?? 0) < 0.4 || (pb.visibility ?? 0) < 0.4) continue;
    ctx.beginPath();
    ctx.moveTo(pa.x * width, pa.y * height);
    ctx.lineTo(pb.x * width, pb.y * height);
    ctx.stroke();
  }
  for (const point of landmarks) {
    if ((point.visibility ?? 0) < 0.4) continue;
    ctx.fillStyle = "#7c5cff";
    ctx.beginPath();
    ctx.arc(point.x * width, point.y * height, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (trajectory?.length) {
    for (let i = 1; i < trajectory.length; i += 1) {
      ctx.strokeStyle = trajectory[i].color;
      ctx.beginPath();
      ctx.moveTo(trajectory[i - 1].x * width, trajectory[i - 1].y * height);
      ctx.lineTo(trajectory[i].x * width, trajectory[i].y * height);
      ctx.stroke();
    }
  }
}
