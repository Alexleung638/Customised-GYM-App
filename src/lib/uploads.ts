import { mkdir, writeFile, unlink, readFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

export const DATA_DIR = path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);

export function assertImage(file: File) {
  if (!IMAGE_TYPES.has(file.type)) {
    throw new Error("Meal photos must be JPEG, PNG, or WebP");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Meal photos must be 8 MB or smaller");
  }
}

export function assertVideo(file: File) {
  if (!VIDEO_TYPES.has(file.type) && !file.name.match(/\.(mp4|webm|mov)$/i)) {
    throw new Error("Videos must be MP4, WebM, or MOV");
  }
  if (file.size > 80 * 1024 * 1024) {
    throw new Error("Videos must be 80 MB or smaller");
  }
}

export async function saveUpload(userId: string, file: File, kind: "meals" | "videos") {
  const ext = path.extname(file.name) || (kind === "meals" ? ".jpg" : ".mp4");
  const dir = path.join(UPLOAD_DIR, userId, kind);
  await mkdir(dir, { recursive: true });
  const storedName = `${randomUUID()}${ext.toLowerCase()}`;
  const storedPath = path.join(dir, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(storedPath, buffer);
  return { storedPath, sizeBytes: buffer.length };
}

export async function readUpload(storedPath: string) {
  const resolved = path.resolve(storedPath);
  if (!resolved.startsWith(path.resolve(UPLOAD_DIR))) {
    throw new Error("Invalid file path");
  }
  return readFile(resolved);
}

export async function deleteUpload(storedPath: string | null | undefined) {
  if (!storedPath) return;
  const resolved = path.resolve(storedPath);
  if (!resolved.startsWith(path.resolve(UPLOAD_DIR))) return;
  await unlink(resolved).catch(() => undefined);
}
