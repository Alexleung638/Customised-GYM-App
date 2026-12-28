"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Banner, Button, Card, PageHeader, Select } from "@/components/ui";
import { api } from "@/lib/client";
import { analyseSamples, sampleVideo, summariseAnalysis, type ViewAnalysis } from "@/lib/analyze-video";
import { createPoseLandmarker, drawPose, landmarksFromResult } from "@/lib/pose-client";

type Analysis = {
  id: string;
  exerciseName: string;
  exerciseKey: string;
  status: string;
  progress: number;
  errorMessage: string;
  frontVideoId: string | null;
  sideVideoId: string | null;
  result: ReturnType<typeof summariseAnalysis> | null;
};

export default function AnalysisDetailPage() {
  const { id } = useParams<{ id: string }>();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [view, setView] = useState<"front" | "side">("front");
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [showTrajectory, setShowTrajectory] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);

  const currentVideoId = view === "front" ? analysis?.frontVideoId : analysis?.sideVideoId;
  const currentResult: ViewAnalysis | null | undefined = view === "front" ? analysis?.result?.front : analysis?.result?.side;

  async function load() {
    const data = await api<{ analysis: Analysis }>(`/api/analysis/${id}`);
    setAnalysis(data.analysis);
    if (!data.analysis.frontVideoId && data.analysis.sideVideoId) setView("side");
    return data.analysis;
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load analysis"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!analysis || analysis.status === "completed" || analysis.status === "failed") return;
    let cancelled = false;
    (async () => {
      try {
        await api(`/api/analysis/${id}`, { method: "PATCH", body: JSON.stringify({ status: "processing", progress: 1 }) });
        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        video.crossOrigin = "anonymous";
        let front = null;
        let side = null;
        if (analysis.frontVideoId) {
          video.src = `/api/videos/${analysis.frontVideoId}`;
          await video.play().catch(() => undefined);
          video.pause();
          const samples = await sampleVideo(video, (value) => !cancelled && setProgress(analysis.sideVideoId ? Math.round(value / 2) : value));
          front = analyseSamples("front", samples, analysis.exerciseKey || "other", Boolean(analysis.sideVideoId));
        }
        if (analysis.sideVideoId) {
          video.src = `/api/videos/${analysis.sideVideoId}`;
          await video.play().catch(() => undefined);
          video.pause();
          const samples = await sampleVideo(video, (value) => !cancelled && setProgress(analysis.frontVideoId ? 50 + Math.round(value / 2) : value));
          side = analyseSamples("side", samples, analysis.exerciseKey || "other", Boolean(analysis.frontVideoId));
        }
        const result = summariseAnalysis(front, side, analysis.exerciseKey || "other");
        await api(`/api/analysis/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "completed", progress: 100, result }),
        });
        if (!cancelled) await load();
      } catch (err) {
        const message = err instanceof Error ? err.message : "Analysis failed";
        await api(`/api/analysis/${id}`, { method: "PATCH", body: JSON.stringify({ status: "failed", errorMessage: message }) });
        if (!cancelled) setError(message);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis?.id, analysis?.status]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !currentVideoId) return;
    let raf = 0;
    let cancelled = false;
    let landmarker: Awaited<ReturnType<typeof createPoseLandmarker>> | null = null;
    let lastDetect = 0;

    const draw = () => {
      if (cancelled) return;
      if (video.readyState >= 2) {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 360;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          if (showSkeleton && landmarker && analysis?.status === "completed" && performance.now() - lastDetect > 80) {
            try {
              const result = landmarker.detect(video);
              const landmarks = landmarksFromResult(result);
              if (landmarks) {
                drawPose(ctx, landmarks, canvas.width, canvas.height, showTrajectory ? currentResult?.trajectory : undefined);
              }
              lastDetect = performance.now();
            } catch {
              // Overlay stays optional if a frame cannot be processed.
            }
          } else if (showTrajectory && currentResult?.trajectory) {
            drawPose(ctx, [], canvas.width, canvas.height, currentResult.trajectory);
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };

    if (showSkeleton && analysis?.status === "completed") {
      createPoseLandmarker("IMAGE")
        .then((created) => {
          if (cancelled) {
            created.close();
            return;
          }
          landmarker = created;
        })
        .catch(() => undefined);
    }

    raf = requestAnimationFrame(draw);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      landmarker?.close();
    };
  }, [currentVideoId, showSkeleton, showTrajectory, currentResult, analysis?.status]);

  const measurements = useMemo(() => currentResult?.measurements || [], [currentResult]);

  if (!analysis) return <p className="muted">Loading analysis…</p>;

  return (
    <div className="grid gap-4">
      <PageHeader title={analysis.exerciseName || "Movement analysis"} subtitle="Estimates from pose tracking. No PDF report is generated." />
      {error || analysis.errorMessage ? <Banner tone="error">{error || analysis.errorMessage}</Banner> : null}
      {analysis.status === "pending" || analysis.status === "processing" ? <Banner>Analysing video… {progress || analysis.progress}%</Banner> : null}
      {analysis.result?.headline ? <Banner tone={analysis.result.confidence < 0.45 ? "warn" : "ok"}>{analysis.result.headline}</Banner> : null}

      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          {analysis.frontVideoId ? <Button variant={view === "front" ? "primary" : "secondary"} onClick={() => setView("front")}>Front</Button> : null}
          {analysis.sideVideoId ? <Button variant={view === "side" ? "primary" : "secondary"} onClick={() => setView("side")}>Side</Button> : null}
          <Button variant="secondary" onClick={() => setShowSkeleton((value) => !value)}>{showSkeleton ? "Hide skeleton" : "Show skeleton"}</Button>
          <Button variant="secondary" onClick={() => setShowTrajectory((value) => !value)}>{showTrajectory ? "Hide trajectories" : "Show trajectories"}</Button>
        </div>
        {currentVideoId ? (
          <>
            <video
          ref={videoRef}
          src={`/api/videos/${currentVideoId}`}
          className="hidden"
          playsInline
          muted
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
            <canvas ref={canvasRef} className="w-full rounded-2xl bg-black" />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => { const video = videoRef.current; if (!video) return; if (video.paused) { video.play(); setPlaying(true); } else { video.pause(); setPlaying(false); } }}>{playing ? "Pause" : "Play"}</Button>
              <Button variant="secondary" onClick={() => { const video = videoRef.current; if (video) { video.currentTime = 0; video.play(); setPlaying(true); } }}>Replay</Button>
              <input
                type="range"
                min={0}
                max={100}
                defaultValue={0}
                onChange={(e) => {
                  const video = videoRef.current;
                  if (video?.duration) video.currentTime = (Number(e.target.value) / 100) * video.duration;
                }}
              />
            </div>
          </>
        ) : (
          <p className="muted">This view was not uploaded.</p>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">{view === "front" ? "Front assessment" : "Side assessment"}</h2>
          {currentResult ? (
            <>
              <p className="muted mt-2 text-sm">Confidence {Math.round(currentResult.confidence * 100)}% · estimated reps {currentResult.reps}</p>
              <ul className="mt-3 grid gap-2 text-sm">
                {currentResult.observations.map((item) => <li key={item}>{item}</li>)}
                {currentResult.missingViewNotes.map((item) => <li key={item} className="muted">{item}</li>)}
              </ul>
            </>
          ) : (
            <p className="muted mt-2 text-sm">Results appear after processing.</p>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">Joint measurements</h2>
          {measurements.length ? (
            <ul className="mt-3 grid gap-2 text-sm">
              {measurements.map((item) => (
                <li key={item.name} className="rounded-2xl border border-white/8 px-3 py-2">
                  <div>{item.name}: {item.value?.toFixed(1)} {item.unit}</div>
                  <div className="muted text-xs">t={item.timestamp.toFixed(2)}s · confidence {Math.round(item.confidence * 100)}% · {item.reference}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted mt-2 text-sm">No reliable joint measurements yet.</p>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="font-semibold">Correct the exercise</h2>
        <div className="mt-3 flex gap-2">
          <Select value={analysis.exerciseKey} onChange={(e) => setAnalysis({ ...analysis, exerciseKey: e.target.value })}>
            {["shoulder-press", "bench-press", "squat", "deadlift", "curl", "lateral-raise", "lunge", "row", "push-up", "other"].map((key) => (
              <option key={key}>{key}</option>
            ))}
          </Select>
          <Button
            variant="secondary"
            onClick={async () => {
              await api(`/api/analysis/${id}`, {
                method: "PATCH",
                body: JSON.stringify({ exerciseKey: analysis.exerciseKey, exerciseName: analysis.exerciseKey, status: "pending", result: null }),
              });
              await load();
            }}
          >
            Re-run with this exercise
          </Button>
        </div>
        {analysis.result?.assumptions ? (
          <ul className="muted mt-3 grid gap-1 text-xs">
            {analysis.result.assumptions.map((item) => <li key={item}>{item}</li>)}
          </ul>
        ) : null}
      </Card>
    </div>
  );
}
