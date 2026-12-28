"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Banner, Card, EmptyState, PageHeader, Select } from "@/components/ui";
import { api } from "@/lib/client";

type Progress = {
  empty: boolean;
  weekly: { completedSessions: number; frequency: number; exercisesCompleted: number; days: Array<{ date: string; sessions: number }>; consistency: number };
  monthly: { completedSessions: number; weeks: Array<{ label: string; sessions: number }>; frequentExercises: Array<{ id: string; name: string; sets: number }>; loadTrend: Array<{ date: string; exercise: string; weightKg: number | null; reps: number | null }> };
  exerciseHistory: Array<{ sessionId: string; date: string; title: string; sets: Array<{ setIndex: number; reps: number | null; weightKg: number | null }> }> | null;
  analysisHistory: Array<{ id: string; exerciseName: string; createdAt: string }>;
  notes: string[];
};

export default function ProgressPage() {
  const [data, setData] = useState<Progress | null>(null);
  const [exerciseId, setExerciseId] = useState("");
  const [error, setError] = useState("");

  async function load(id = exerciseId) {
    const result = await api<Progress>(`/api/progress${id ? `?exerciseId=${id}` : ""}`);
    setData(result);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load progress"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) return <Banner tone="error">{error}</Banner>;
  if (!data) return <p className="muted">Loading progress…</p>;

  return (
    <div className="grid gap-4">
      <PageHeader title="Progress" subtitle="Weekly and monthly views from saved workouts. Consistency and practice count, not only heavier loads." />
      {data.notes.map((note) => <Banner key={note}>{note}</Banner>)}
      {data.empty ? (
        <EmptyState title="No completed workouts yet" body="Finish a session to see charts. Empty history is expected until then." />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Card><div className="muted text-sm">This week</div><div className="mt-2 text-3xl font-semibold">{data.weekly.completedSessions}</div><div className="muted text-sm">sessions · {data.weekly.consistency} active days</div></Card>
            <Card><div className="muted text-sm">Exercises this week</div><div className="mt-2 text-3xl font-semibold">{data.weekly.exercisesCompleted}</div></Card>
            <Card><div className="muted text-sm">This month</div><div className="mt-2 text-3xl font-semibold">{data.monthly.completedSessions}</div><div className="muted text-sm">completed sessions</div></Card>
          </div>
          <Card>
            <h2 className="font-semibold">Weekly sessions</h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.weekly.days}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#9aa3b5" />
                  <YAxis allowDecimals={false} stroke="#9aa3b5" />
                  <Tooltip />
                  <Bar dataKey="sessions" fill="#c8f542" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <h2 className="font-semibold">Recent weekly frequency</h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.monthly.weeks}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#9aa3b5" />
                  <YAxis allowDecimals={false} stroke="#9aa3b5" />
                  <Tooltip />
                  <Line type="monotone" dataKey="sessions" stroke="#7c5cff" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <h2 className="font-semibold">Frequent exercises this month</h2>
            <div className="mt-3 flex gap-2">
              <Select value={exerciseId} onChange={async (e) => { setExerciseId(e.target.value); await load(e.target.value); }}>
                <option value="">Choose an exercise</option>
                {data.monthly.frequentExercises.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </Select>
            </div>
            <ul className="mt-3 grid gap-2 text-sm">
              {data.monthly.frequentExercises.map((item) => <li key={item.id}>{item.name}: {item.sets} completed sets</li>)}
            </ul>
            {data.exerciseHistory ? (
              <ul className="mt-4 grid gap-2 text-sm">
                {data.exerciseHistory.map((row) => (
                  <li key={row.sessionId} className="rounded-2xl border border-white/8 px-3 py-2">
                    {new Date(row.date).toLocaleDateString()} · {row.sets.map((set) => `${set.reps ?? "-"} reps${set.weightKg != null ? ` @ ${set.weightKg} kg` : ""}`).join(", ")}
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>
        </>
      )}
      <Card>
        <h2 className="font-semibold">Movement analysis history</h2>
        {data.analysisHistory.length ? (
          <ul className="mt-3 grid gap-2 text-sm">
            {data.analysisHistory.map((item) => <li key={item.id}>{item.exerciseName || "Analysis"} · {new Date(item.createdAt).toLocaleString()}</li>)}
          </ul>
        ) : (
          <p className="muted mt-2 text-sm">No completed video analyses yet.</p>
        )}
      </Card>
    </div>
  );
}
