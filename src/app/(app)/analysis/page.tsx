"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Banner, Button, Card, EmptyState, PageHeader, Select } from "@/components/ui";
import { api } from "@/lib/client";

type Analysis = { id: string; exerciseName: string; status: string; createdAt: string };

const KEYS = [
  ["shoulder-press", "Shoulder press"],
  ["bench-press", "Bench press"],
  ["squat", "Squat"],
  ["deadlift", "Deadlift"],
  ["curl", "Curl"],
  ["lateral-raise", "Lateral raise"],
  ["lunge", "Lunge"],
  ["row", "Row"],
  ["push-up", "Push-up"],
  ["other", "Other / unsure"],
];

export default function AnalysisListPage() {
  const router = useRouter();
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [front, setFront] = useState<File | null>(null);
  const [side, setSide] = useState<File | null>(null);
  const [exerciseKey, setExerciseKey] = useState("squat");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(true);

  useEffect(() => {
    Promise.all([
      api<{ analyses: Analysis[] }>("/api/analysis").then((data) => setAnalyses(data.analyses)),
      api<{ ai: { available: boolean } }>("/api/status").then((data) => setAiAvailable(data.ai.available)),
    ]).catch((err) => setError(err instanceof Error ? err.message : "Could not load analyses"));
  }, []);

  async function upload(file: File, view: "front" | "side") {
    const form = new FormData();
    form.set("video", file);
    form.set("view", view);
    return api<{ video: { id: string } }>("/api/videos", { method: "POST", body: form });
  }

  async function start() {
    setBusy(true);
    setError("");
    try {
      if (!front && !side) throw new Error("Upload a front-view video, a side-view video, or both.");
      const frontVideo = front ? await upload(front, "front") : null;
      const sideVideo = side ? await upload(side, "side") : null;
      const created = await api<{ analysis: { id: string } }>("/api/analysis", {
        method: "POST",
        body: JSON.stringify({
          frontVideoId: frontVideo?.video.id,
          sideVideoId: sideVideo?.video.id,
          exerciseKey,
          exerciseName: KEYS.find((item) => item[0] === exerciseKey)?.[1] || exerciseKey,
        }),
      });
      router.push(`/analysis/${created.analysis.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start analysis");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <PageHeader title="Exercise analysis" subtitle="Upload front and/or side video. Pose tracking runs in the app. Measurements are estimates, not a diagnosis." />
      <Banner>
        Record with the full body visible, a stable camera, unobstructed joints, adequate lighting, and the movement in frame. One view is allowed; some measurements need the other angle.
      </Banner>
      {!aiAvailable ? <Banner tone="warn">Automatic exercise identification needs OPENAI_API_KEY. You can still choose the exercise manually and run pose analysis.</Banner> : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Front-view video
            <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => setFront(e.target.files?.[0] || null)} />
          </label>
          <label className="grid gap-1 text-sm">Side-view video
            <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => setSide(e.target.files?.[0] || null)} />
          </label>
        </div>
        <label className="mt-3 grid gap-1 text-sm">Exercise
          <Select value={exerciseKey} onChange={(e) => setExerciseKey(e.target.value)}>
            {KEYS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </label>
        <Button className="mt-4" onClick={start} disabled={busy}>{busy ? "Uploading…" : "Upload and analyse"}</Button>
      </Card>
      <Card>
        <h2 className="font-semibold">Previous analyses</h2>
        {analyses.length ? (
          <ul className="mt-3 grid gap-2">
            {analyses.map((item) => (
              <li key={item.id} className="flex items-center justify-between rounded-2xl border border-white/8 px-3 py-2">
                <Link href={`/analysis/${item.id}`}>{item.exerciseName || "Untitled"} · {item.status}</Link>
                <Button variant="danger" onClick={async () => { await api(`/api/analysis/${item.id}`, { method: "DELETE" }); setAnalyses(analyses.filter((row) => row.id !== item.id)); }}>Delete</Button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3"><EmptyState title="No analyses yet" body="Upload a lift video to see skeleton tracking, joint angles, and trajectories." /></div>
        )}
      </Card>
    </div>
  );
}
