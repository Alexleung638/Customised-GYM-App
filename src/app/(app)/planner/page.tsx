"use client";

import { useEffect, useState } from "react";
import { Banner, Button, Card, EmptyState, Input, PageHeader, Select } from "@/components/ui";
import { api } from "@/lib/client";

type PlanExercise = { id: string; sets: number; reps: string; restSec: number; notes: string; exercise: { id: string; name: string } };
type PlanDay = { id: string; weekday: string; title: string; focus: string; warmup: string; recovery: string; status: string; feedback: string; exercises: PlanExercise[] };
type Plan = { id: string; title: string; notes: string; source: string; days: PlanDay[] };
type Exercise = { id: string; name: string };

export default function PlannerPage() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load() {
    const [planData, exerciseData] = await Promise.all([
      api<{ plan: Plan | null }>("/api/planner"),
      api<{ exercises: Exercise[] }>("/api/exercises"),
    ]);
    setPlan(planData.plan);
    setExercises(exerciseData.exercises);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load planner"));
  }, []);

  async function generate() {
    setLoading(true);
    setError("");
    try {
      const data = await api<{ plan: Plan }>("/api/planner", { method: "POST" });
      setPlan(data.plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate a plan");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-4">
      <PageHeader
        title="Workout planner"
        subtitle="A weekly schedule from your profile, equipment, and recent sessions. Intensity is not raised automatically."
        action={<Button onClick={generate} disabled={loading}>{loading ? "Generating…" : plan ? "Generate a new week" : "Generate week"}</Button>}
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {plan ? <Banner>{plan.notes}</Banner> : <EmptyState title="No plan yet" body="Generate a week after onboarding. You can edit, skip, replace, or complete sessions." action={<Button onClick={generate}>Generate week</Button>} />}
      {plan?.days.map((day) => (
        <Card key={day.id}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="muted text-xs">{day.weekday}</div>
              <h2 className="text-lg font-semibold">{day.title}</h2>
            </div>
            {day.focus !== "recovery" ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={async () => { await api(`/api/planner/days/${day.id}`, { method: "PATCH", body: JSON.stringify({ status: "completed" }) }); await load(); }}>Complete</Button>
                <Button variant="secondary" onClick={async () => { await api(`/api/planner/days/${day.id}`, { method: "PATCH", body: JSON.stringify({ status: "skipped" }) }); await load(); }}>Skip</Button>
              </div>
            ) : null}
          </div>
          <p className="muted mt-2 text-sm">Warm-up: {day.warmup}</p>
          <p className="muted text-sm">Recovery: {day.recovery}</p>
          <p className="mt-1 text-sm">Status: {day.status}</p>
          <ul className="mt-3 grid gap-2">
            {day.exercises.map((item) => (
              <li key={item.id} className="grid gap-2 rounded-2xl border border-white/8 p-3 sm:grid-cols-[1fr_80px_90px_auto]">
                <Select
                  value={item.exercise.id}
                  onChange={async (e) => {
                    await api(`/api/planner/exercises/${item.id}`, { method: "PATCH", body: JSON.stringify({ exerciseId: e.target.value }) });
                    await load();
                  }}
                >
                  {exercises.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
                </Select>
                <Input
                  type="number"
                  defaultValue={item.sets}
                  onBlur={async (e) => { await api(`/api/planner/exercises/${item.id}`, { method: "PATCH", body: JSON.stringify({ sets: Number(e.target.value) }) }); await load(); }}
                />
                <Input
                  defaultValue={item.reps}
                  onBlur={async (e) => { await api(`/api/planner/exercises/${item.id}`, { method: "PATCH", body: JSON.stringify({ reps: e.target.value }) }); await load(); }}
                />
                <Button variant="danger" onClick={async () => { await api(`/api/planner/exercises/${item.id}`, { method: "DELETE" }); await load(); }}>Remove</Button>
              </li>
            ))}
          </ul>
          {day.focus !== "recovery" ? (
            <div className="mt-3 flex gap-2">
              <Select id={`add-${day.id}`} defaultValue={exercises[0]?.id}>
                {exercises.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
              </Select>
              <Button
                variant="secondary"
                onClick={async () => {
                  const select = document.getElementById(`add-${day.id}`) as HTMLSelectElement | null;
                  if (!select?.value) return;
                  await api(`/api/planner/days/${day.id}/exercises`, { method: "POST", body: JSON.stringify({ exerciseId: select.value }) });
                  await load();
                }}
              >
                Add exercise
              </Button>
            </div>
          ) : null}
          <Input
            className="mt-3"
            placeholder="Session feedback"
            defaultValue={day.feedback}
            onBlur={async (e) => {
              await api(`/api/planner/days/${day.id}`, { method: "PATCH", body: JSON.stringify({ feedback: e.target.value }) });
            }}
          />
        </Card>
      ))}
    </div>
  );
}
