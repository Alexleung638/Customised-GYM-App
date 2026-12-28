"use client";

import { useEffect, useRef, useState } from "react";
import { Banner, Button, Card, PageHeader, Select } from "@/components/ui";
import { POSE, angleDeg, reliable } from "@/lib/pose-math";
import { createPoseLandmarker, drawPose, landmarksFromResult } from "@/lib/pose-client";

export default function LivePage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [exercise, setExercise] = useState("squat");
  const [running, setRunning] = useState(false);
  const [feedback, setFeedback] = useState("Allow camera access, then stand so your whole body is visible.");
  const [reps, setReps] = useState(0);
  const [error, setError] = useState("");
  const phase = useRef<"up" | "down">("up");
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function start() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setRunning(true);
      setFeedback("Camera is on. Processing stays on this device. Recordings are not stored.");
    } catch {
      setError("Camera permission was denied or no camera is available.");
    }
  }

  function stop() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setRunning(false);
    setFeedback("Session stopped. No camera recording was saved.");
  }

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let cancelled = false;
    (async () => {
      const landmarker = await createPoseLandmarker("VIDEO");
      let lastTs = 0;
      const loop = () => {
        if (cancelled) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState >= 2) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          lastTs += 33;
          const result = landmarker.detectForVideo(video, lastTs);
          const landmarks = landmarksFromResult(result);
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            if (landmarks) drawPose(ctx, landmarks, canvas.width, canvas.height);
          }
          if (!landmarks) {
            setFeedback("Body not detected clearly. Step back so the full body is in frame.");
          } else {
            const visible = landmarks.filter((point) => (point.visibility ?? 0) > 0.5).length;
            if (visible < 8) setFeedback("Several joints are hidden. Improve lighting and keep the camera still.");
            else if (landmarks[POSE.leftAnkle].y > 0.98 || landmarks[POSE.nose].y < 0.02) setFeedback("Part of the body is leaving the frame. Reposition the camera.");
            else if (reliable(landmarks[POSE.leftWrist]) && reliable(landmarks[POSE.rightWrist]) && Math.abs(landmarks[POSE.leftWrist].y - landmarks[POSE.rightWrist].y) > 0.08) {
              setFeedback("Left and right arm positions differ in this frame.");
            } else setFeedback("Tracking is active. Counts and cues are estimates from 2D pose.");

            let angle: number | null = null;
            if (exercise === "squat" || exercise === "lunge") {
              if (reliable(landmarks[POSE.leftHip]) && reliable(landmarks[POSE.leftKnee]) && reliable(landmarks[POSE.leftAnkle])) {
                angle = angleDeg(landmarks[POSE.leftHip], landmarks[POSE.leftKnee], landmarks[POSE.leftAnkle]);
              }
            } else if (reliable(landmarks[POSE.leftShoulder]) && reliable(landmarks[POSE.leftElbow]) && reliable(landmarks[POSE.leftWrist])) {
              angle = angleDeg(landmarks[POSE.leftShoulder], landmarks[POSE.leftElbow], landmarks[POSE.leftWrist]);
            }
            if (angle != null) {
              if (phase.current === "up" && angle < 100) phase.current = "down";
              if (phase.current === "down" && angle > 150) {
                phase.current = "up";
                setReps((value) => value + 1);
              }
            }
          }
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    })().catch(() => setError("Pose model could not start in this browser."));
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [running, exercise]);

  return (
    <div className="grid gap-4">
      <PageHeader title="Live camera" subtitle="Real-time pose overlay and basic cues. Accuracy depends on the camera, lighting, and model." />
      <Banner>Camera frames are processed in the browser and are not stored unless you separately upload a video on the analysis page.</Banner>
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Card>
        <div className="flex flex-wrap gap-2">
          <Select value={exercise} onChange={(e) => { setExercise(e.target.value); setReps(0); phase.current = "up"; }}>
            <option value="squat">Squat</option>
            <option value="lunge">Lunge</option>
            <option value="shoulder-press">Shoulder press</option>
            <option value="curl">Curl</option>
            <option value="push-up">Push-up</option>
          </Select>
          {!running ? <Button onClick={start}>Start session</Button> : <Button variant="secondary" onClick={stop}>Stop</Button>}
          <Button variant="secondary" onClick={() => { setReps(0); phase.current = "up"; }}>Reset reps</Button>
        </div>
        <video ref={videoRef} className="hidden" playsInline muted />
        <canvas ref={canvasRef} className="mt-4 w-full rounded-2xl bg-black" />
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/8 p-3">Estimated reps: {reps}</div>
          <div className="rounded-2xl border border-white/8 p-3">{feedback}</div>
        </div>
      </Card>
    </div>
  );
}
