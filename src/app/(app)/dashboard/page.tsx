"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Banner, Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { api } from "@/lib/client";

type Dashboard = {
  profile: { displayName: string; isMinor: boolean } | null;
  todayPlan: { id: string; title: string; weekday: string; status: string; exercises: Array<{ name: string; sets: number; reps: string }> } | null;
  recentSessions: Array<{ id: string; title: string; status: string; startedAt: string; items: Array<{ exercise: { name: string } }> }>;
  weeklyActivity: { completedSessions: number; completedSets: number };
  recentMeals: Array<{ id: string; title: string; eatenAt: string; components: string[] }>;
  recentAnalyses: Array<{ id: string; exerciseName: string; status: string }>;
};

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Dashboard>("/api/dashboard")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load dashboard"));
  }, []);

  async function startWorkout() {
    const result = await api<{ session: { id: string } }>("/api/workouts", {
      method: "POST",
      body: JSON.stringify({ title: "Quick workout" }),
    });
    router.push(`/workouts/${result.session.id}`);
  }

  if (error) return <Banner tone="error">{error}</Banner>;
  if (!data) return <p className="muted">Loading dashboard…</p>;

  return (
    <div className="grid gap-4">
      <PageHeader
        title={`Welcome${data.profile?.displayName ? `, ${data.profile.displayName}` : ""}`}
        subtitle="Today’s plan, recent training, meals, and shortcuts."
        action={<Button onClick={startWorkout}>Log a workout</Button>}
      />
      {data.profile?.isMinor ? (
        <Banner tone="warn">Minor safeguards are on. Nutrition and training stay balanced, with no calorie-deficit or weight-loss targets.</Banner>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <div className="muted text-sm">This week</div>
          <div className="mt-2 text-3xl font-semibold">{data.weeklyActivity.completedSessions}</div>
          <div className="muted text-sm">completed sessions · {data.weeklyActivity.completedSets} {data.weeklyActivity.completedSets === 1 ? "set" : "sets"}</div>
        </Card>
        <Card>
          <div className="muted text-sm">Today’s plan</div>
          {data.todayPlan ? (
            <>
              <div className="mt-2 text-xl font-semibold">{data.todayPlan.title}</div>
              <p className="muted mt-1 text-sm">{data.todayPlan.exercises.map((item) => item.name).join(", ") || "Recovery day"}</p>
              <Link href="/planner" className="mt-3 inline-block text-sm text-[var(--accent)]">Open planner</Link>
            </>
          ) : (
            <>
              <p className="muted mt-2 text-sm">No plan yet.</p>
              <Link href="/planner" className="mt-3 inline-block text-sm text-[var(--accent)]">Generate a week</Link>
            </>
          )}
        </Card>
        <Card>
          <div className="muted text-sm">Shortcuts</div>
          <div className="mt-3 grid gap-2">
            <Link href="/assistant" className="btn btn-secondary">Ask the assistant</Link>
            <Link href="/analysis" className="btn btn-secondary">Analyse a lift video</Link>
            <Link href="/nutrition" className="btn btn-secondary">Log a meal</Link>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Recent sessions</h2>
          {data.recentSessions.length ? (
            <ul className="mt-3 grid gap-2">
              {data.recentSessions.map((session) => (
                <li key={session.id}>
                  <Link href={`/workouts/${session.id}`} className="block rounded-2xl border border-white/8 px-3 py-2 hover:bg-white/5">
                    <div className="flex justify-between gap-3">
                      <span>{session.title}</span>
                      <span className="muted text-sm">{session.status}</span>
                    </div>
                    <div className="muted text-xs">{session.items.map((item) => item.exercise.name).join(", ") || "No exercises yet"}</div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3"><EmptyState title="No workouts yet" body="Start a session and add exercises, sets, reps, and load." /></div>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">Recent food entries</h2>
          {data.recentMeals.length ? (
            <ul className="mt-3 grid gap-2">
              {data.recentMeals.map((meal) => (
                <li key={meal.id} className="rounded-2xl border border-white/8 px-3 py-2">
                  <div>{meal.title}</div>
                  <div className="muted text-xs">{meal.components.join(", ") || "No confirmed foods yet"}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted mt-3 text-sm">No meals saved. Search USDA foods or upload a photo on the Nutrition page.</p>
          )}
          <h2 className="mt-5 font-semibold">Recent movement analysis</h2>
          {data.recentAnalyses.length ? (
            <ul className="mt-3 grid gap-2">
              {data.recentAnalyses.map((item) => (
                <li key={item.id}>
                  <Link href={`/analysis/${item.id}`} className="text-sm text-[var(--accent)]">
                    {item.exerciseName || "Untitled analysis"} · {item.status}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted mt-2 text-sm">No video analyses yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
