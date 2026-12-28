"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Banner, Button, Card, Input, PageHeader, Select } from "@/components/ui";
import { api } from "@/lib/client";

type SetRow = { id: string; setIndex: number; reps: number | null; weightKg: number | null; resistance: string; completed: boolean; notes: string };
type Item = { id: string; restSec: number; notes: string; exercise: { name: string; cues: string[] }; sets: SetRow[] };
type Session = { id: string; title: string; notes: string; status: string; items: Item[] };
type Exercise = { id: string; name: string };

function SetEditor({
  set,
  onSaved,
}: {
  set: SetRow;
  onSaved: (session: Session) => void;
}) {
  const [reps, setReps] = useState(set.reps?.toString() ?? "");
  const [weightKg, setWeightKg] = useState(set.weightKg?.toString() ?? "");
  const [resistance, setResistance] = useState(set.resistance);
  const [completed, setCompleted] = useState(set.completed);
  const dirty = useState({ reps: false, weightKg: false, resistance: false })[0];
  const focused = useState({ current: "" as "" | "reps" | "weightKg" | "resistance" })[0];

  useEffect(() => {
    if (!dirty.reps && focused.current !== "reps") setReps(set.reps?.toString() ?? "");
    if (!dirty.weightKg && focused.current !== "weightKg") setWeightKg(set.weightKg?.toString() ?? "");
    if (!dirty.resistance && focused.current !== "resistance") setResistance(set.resistance);
    setCompleted(set.completed);
  }, [set.id, set.reps, set.weightKg, set.resistance, set.completed, dirty, focused]);

  async function save(patch: Record<string, unknown>) {
    const data = await api<{ session: Session }>(`/api/workouts/sets/${set.id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    onSaved(data.session);
  }

  return (
    <tr className="border-t border-white/8">
      <td className="py-2">{set.setIndex}</td>
      <td>
        <Input
          type="number"
          value={reps}
          onFocus={() => { focused.current = "reps"; }}
          onChange={(e) => { dirty.reps = true; setReps(e.target.value); }}
          onBlur={() => {
            focused.current = "";
            dirty.reps = false;
            void save({ reps: reps === "" ? null : Number(reps) });
          }}
        />
      </td>
      <td>
        <Input
          type="number"
          value={weightKg}
          onFocus={() => { focused.current = "weightKg"; }}
          onChange={(e) => { dirty.weightKg = true; setWeightKg(e.target.value); }}
          onBlur={() => {
            focused.current = "";
            dirty.weightKg = false;
            void save({ weightKg: weightKg === "" ? null : Number(weightKg) });
          }}
        />
      </td>
      <td>
        <Input
          value={resistance}
          onFocus={() => { focused.current = "resistance"; }}
          onChange={(e) => { dirty.resistance = true; setResistance(e.target.value); }}
          onBlur={() => {
            focused.current = "";
            dirty.resistance = false;
            void save({ resistance });
          }}
        />
      </td>
      <td>
        <input
          type="checkbox"
          checked={completed}
          onChange={async (e) => {
            setCompleted(e.target.checked);
            await save({ completed: e.target.checked });
          }}
        />
      </td>
      <td>
        <Button
          variant="secondary"
          onClick={async () => {
            const data = await api<{ session: Session }>(`/api/workouts/sets/${set.id}`, { method: "DELETE" });
            onSaved(data.session);
          }}
        >
          Delete
        </Button>
      </td>
    </tr>
  );
}

export default function WorkoutDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [exerciseId, setExerciseId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [workout, library] = await Promise.all([
      api<{ session: Session }>(`/api/workouts/${id}`),
      api<{ exercises: Exercise[] }>("/api/exercises"),
    ]);
    setSession(workout.session);
    setExercises(library.exercises);
    setExerciseId((current) => current || library.exercises[0]?.id || "");
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load workout"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function refresh(next: Session) {
    setSession(next);
  }

  if (error) return <Banner tone="error">{error}</Banner>;
  if (!session) return <p className="muted">Loading workout…</p>;

  return (
    <div className="grid gap-4">
      <PageHeader
        title={session.title}
        subtitle={session.status === "completed" ? "Completed session" : "Log sets as you train. Completing a rep target does not auto-increase load."}
        action={
          <div className="flex gap-2">
            {session.status !== "completed" ? (
              <Button onClick={async () => refresh((await api<{ session: Session }>(`/api/workouts/${id}`, { method: "PATCH", body: JSON.stringify({ status: "completed" }) })).session)}>
                Mark complete
              </Button>
            ) : null}
            <Button variant="danger" onClick={async () => { await api(`/api/workouts/${id}`, { method: "DELETE" }); router.push("/workouts"); }}>
              Delete
            </Button>
          </div>
        }
      />
      <Card>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <Input value={session.title} onChange={(e) => setSession({ ...session, title: e.target.value })} onBlur={async () => refresh((await api<{ session: Session }>(`/api/workouts/${id}`, { method: "PATCH", body: JSON.stringify({ title: session.title }) })).session)} />
          <div className="flex gap-2">
            <Select value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
              {exercises.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
            </Select>
            <Button variant="secondary" onClick={async () => refresh((await api<{ session: Session }>(`/api/workouts/${id}/items`, { method: "POST", body: JSON.stringify({ exerciseId }) })).session)}>
              Add exercise
            </Button>
          </div>
        </div>
      </Card>
      {session.items.map((item) => (
        <Card key={item.id}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">{item.exercise.name}</h2>
              <p className="muted text-xs">{item.exercise.cues.join(" · ")}</p>
            </div>
            <Button variant="danger" onClick={async () => refresh((await api<{ session: Session }>(`/api/workouts/items/${item.id}`, { method: "DELETE" })).session)}>Remove</Button>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="muted text-left">
                <tr>
                  <th className="py-2">Set</th>
                  <th>Reps</th>
                  <th>kg</th>
                  <th>Resistance</th>
                  <th>Done</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {item.sets.map((set) => (
                  <SetEditor key={set.id} set={set} onSaved={refresh} />
                ))}
              </tbody>
            </table>
          </div>
          <Button className="mt-3" variant="secondary" onClick={async () => refresh((await api<{ session: Session }>(`/api/workouts/items/${item.id}/sets`, { method: "POST" })).session)}>
            Add set
          </Button>
        </Card>
      ))}
    </div>
  );
}
