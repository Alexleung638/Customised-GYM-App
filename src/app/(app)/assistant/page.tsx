"use client";

import { FormEvent, useEffect, useState } from "react";
import { Banner, Button, Card, PageHeader, Textarea } from "@/components/ui";
import { api } from "@/lib/client";

type Message = { id: string; role: string; content: string };

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [available, setAvailable] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ messages: Message[]; ai: { available: boolean } }>("/api/assistant");
    setMessages(data.messages);
    setAvailable(data.ai.available);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load assistant"));
  }, []);

  async function send(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/assistant", { method: "POST", body: JSON.stringify({ message: text }) });
      setText("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assistant failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <PageHeader title="AI assistant" subtitle="Answers use your saved workouts, meals, plan, and analyses. Missing records are not invented." />
      {!available ? <Banner tone="warn">The assistant needs OPENAI_API_KEY on the server. Workout logging, planning, USDA nutrition, and pose analysis still work.</Banner> : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Card className="min-h-80">
        {messages.length ? (
          <ul className="grid gap-3">
            {messages.map((message) => (
              <li key={message.id} className={`rounded-2xl px-3 py-2 text-sm ${message.role === "user" ? "bg-white/8" : "bg-[rgba(200,245,66,0.08)]"}`}>
                <div className="muted mb-1 text-xs">{message.role === "user" ? "You" : "Assistant"}</div>
                <div className="whitespace-pre-wrap">{message.content}</div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted text-sm">Ask about an exercise, your recent sessions, a saved analysis, or balanced meal ideas.</p>
        )}
      </Card>
      <form className="grid gap-2" onSubmit={send}>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="What did I train this week?" />
        <div className="flex gap-2">
          <Button disabled={busy || !available}>{busy ? "Sending…" : "Send"}</Button>
          <Button type="button" variant="secondary" onClick={async () => { await api("/api/assistant", { method: "DELETE" }); await load(); }}>Clear chat</Button>
        </div>
      </form>
    </div>
  );
}
