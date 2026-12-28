import Link from "next/link";
import { Activity } from "lucide-react";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-5 py-12">
      <div className="mb-6 flex items-center gap-2 text-[var(--accent)]">
        <Activity />
        <span className="font-semibold tracking-wide">Aether Gym</span>
      </div>
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
        Train with your own history, meals, and movement — not invented numbers.
      </h1>
      <p className="muted mt-5 max-w-2xl text-base sm:text-lg">
        Log workouts, plan the week, look up nutrition from USDA FoodData Central, analyse exercise videos with pose tracking, and ask an assistant that only sees your saved records.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/register" className="btn btn-primary">Create account</Link>
        <Link href="/login" className="btn btn-secondary">Sign in</Link>
      </div>
    </main>
  );
}
