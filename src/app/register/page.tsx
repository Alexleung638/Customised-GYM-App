"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Banner, Button, Card, Input } from "@/components/ui";
import { api } from "@/lib/client";

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ displayName, email, password }),
      });
      router.replace("/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <Card>
        <h1 className="text-2xl font-semibold">Create account</h1>
        <p className="muted mt-1 text-sm">You will finish a short profile next so plans and nutrition stay personal.</p>
        <form className="mt-5 grid gap-3" onSubmit={onSubmit}>
          <Input placeholder="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
          <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input type="password" placeholder="Password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          {error ? <Banner tone="error">{error}</Banner> : null}
          <Button disabled={loading}>{loading ? "Creating…" : "Create account"}</Button>
        </form>
        <p className="muted mt-4 text-sm">
          Already training here? <Link href="/login" className="text-[var(--accent)]">Sign in</Link>
        </p>
      </Card>
    </main>
  );
}
