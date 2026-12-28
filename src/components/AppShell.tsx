"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Apple,
  Bot,
  Camera,
  ChartNoAxesCombined,
  Clapperboard,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  UserRound,
  CalendarDays,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/nutrition", label: "Nutrition", icon: Apple },
  { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/analysis", label: "Exercise Analysis", icon: Clapperboard },
  { href: "/live", label: "Live Camera", icon: Camera },
  { href: "/planner", label: "Workout Planner", icon: CalendarDays },
  { href: "/progress", label: "Progress", icon: ChartNoAxesCombined },
  { href: "/assistant", label: "AI Assistant", icon: Bot },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("Athlete");

  useEffect(() => {
    api<{ profile: { displayName?: string; onboardingComplete?: boolean } | null }>("/api/auth/me")
      .then((data) => {
        if (data.profile?.displayName) setName(data.profile.displayName);
        if (data.profile && !data.profile.onboardingComplete && pathname !== "/onboarding") {
          router.replace("/onboarding");
        }
      })
      .catch(() => router.replace("/login"));
  }, [pathname, router]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-white/8 bg-black/20 p-5 lg:flex lg:flex-col">
        <div className="mb-8 flex items-center gap-2">
          <Activity className="text-[var(--accent)]" />
          <div>
            <div className="font-semibold">Aether Gym</div>
            <div className="muted text-xs">{name}</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm ${
                  active ? "bg-white/8 text-[var(--accent)]" : "text-[var(--muted)] hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <button className="btn btn-secondary mt-4" onClick={logout}>
          <LogOut size={16} /> Sign out
        </button>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/8 bg-[#07080d]/85 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2 font-semibold">
            <Activity className="text-[var(--accent)]" size={18} /> Aether Gym
          </div>
          <button className="btn btn-secondary px-3 py-2" onClick={() => setOpen((value) => !value)} aria-label="Open navigation">
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </header>
        {open ? (
          <div className="border-b border-white/8 bg-[#10131c] p-3 lg:hidden">
            <nav className="grid gap-1">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2 text-sm text-[var(--muted)] hover:bg-white/5 hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
              <button className="btn btn-secondary mt-2" onClick={logout}>
                Sign out
              </button>
            </nav>
          </div>
        ) : null}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 lg:px-8 lg:pb-8">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-white/8 bg-[#07080d]/95 px-1 py-2 lg:hidden">
          {NAV.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} className={`flex flex-col items-center gap-1 text-[10px] ${active ? "text-[var(--accent)]" : "text-[var(--muted)]"}`}>
                <Icon size={18} />
                {item.label.split(" ")[0]}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
