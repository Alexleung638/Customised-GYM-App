"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, Chip, EmptyState, Input, PageHeader } from "@/components/ui";
import { api } from "@/lib/client";

type Exercise = { id: string; name: string; muscleGroup: string; equipment: string; category: string };
type Session = { id: string; title: string; status: string; startedAt: string; items: Array<{ exercise: { name: string }; sets: unknown[] }> };

export default function WorkoutsPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("");
  const muscles = useMemo(() => [...new Set(exercises.map((item) => item.muscleGroup))], [exercises]);

  async function load() {
    const [workoutData, exerciseData] = await Promise.all([
      api<{ sessions: Session[] }>("/api/workouts"),
      api<{ exercises: Exercise[] }>(`/api/exercises?q=${encodeURIComponent(q)}&muscle=${muscle}`),
    ]);
    setSessions(workoutData.sessions);
    setExercises(exerciseData.exercises);
  }

  useEffect(() => {
    load().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, muscle]);

  async function start() {
    const data = await api<{ session: { id: string } }>("/api/workouts", {
      method: "POST",
      body: JSON.stringify({ title: "Workout" }),
    });
    router.push(`/workouts/${data.session.id}`);
  }

  return (
    <div className="grid gap-4">
      <PageHeader title="Workouts" subtitle="Search the library, log sets, and review your own history." action={<Button onClick={start}>Start workout</Button>} />
      <Card>
        <h2 className="font-semibold">Exercise library</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
          <Input placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip active={!muscle} onClick={() => setMuscle("")}>All</Chip>
          {muscles.map((item) => (
            <Chip key={item} active={muscle === item} onClick={() => setMuscle(item)}>{item}</Chip>
          ))}
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {exercises.map((exercise) => (
            <li key={exercise.id} className="rounded-2xl border border-white/8 px-3 py-2">
              <div className="font-medium">{exercise.name}</div>
              <div className="muted text-xs">{exercise.muscleGroup} · {exercise.equipment} · {exercise.category}</div>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="font-semibold">History</h2>
        {sessions.length ? (
          <ul className="mt-3 grid gap-2">
            {sessions.map((session) => (
              <li key={session.id}>
                <Link href={`/workouts/${session.id}`} className="flex items-center justify-between rounded-2xl border border-white/8 px-3 py-3 hover:bg-white/5">
                  <div>
                    <div>{session.title}</div>
                    <div className="muted text-xs">{new Date(session.startedAt).toLocaleString()} · {session.items.length} exercises</div>
                  </div>
                  <span className="muted text-sm">{session.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3"><EmptyState title="No sessions yet" body="Start a workout to record sets, reps, and load." action={<Button onClick={start}>Start workout</Button>} /></div>
        )}
      </Card>
    </div>
  );
}
