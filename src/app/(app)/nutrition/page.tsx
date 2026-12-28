"use client";

import { useEffect, useState } from "react";
import { Banner, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui";
import { api } from "@/lib/client";

type FoodHit = { fdcId: number; description: string; dataType: string };
type Nutrition = {
  description: string;
  fdcId: number;
  portionGrams: number;
  source: string;
  forPortion: Record<string, { label: string; unit: string; value: number }>;
};
type ComponentDraft = {
  name: string;
  identifiedName?: string;
  identificationConf?: number | null;
  portionGrams: number;
  portionSource: string;
  fdcId?: number;
  fdcDescription?: string;
  nutrition?: Nutrition;
  nutritionSource?: string;
  userConfirmed?: boolean;
};
type Meal = {
  id: string;
  title: string;
  confirmed: boolean;
  eatenAt: string;
  components: Array<ComponentDraft & { nutrition: Nutrition | null }>;
};

export default function NutritionPage() {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<FoodHit[]>([]);
  const [drafts, setDrafts] = useState<ComponentDraft[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [title, setTitle] = useState("Meal");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [status, setStatus] = useState<{ ai: { available: boolean; envVar: string } } | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [identifyNote, setIdentifyNote] = useState("");

  async function loadMeals() {
    const data = await api<{ meals: Meal[] }>("/api/meals");
    setMeals(data.meals);
  }

  useEffect(() => {
    Promise.all([loadMeals(), api<{ ai: { available: boolean; envVar: string } }>("/api/status").then(setStatus)]).catch((err) =>
      setError(err instanceof Error ? err.message : "Could not load nutrition"),
    );
  }, []);

  async function search() {
    setError("");
    try {
      const data = await api<{ foods: FoodHit[] }>(`/api/nutrition/search?q=${encodeURIComponent(query)}`);
      setHits(data.foods);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    }
  }

  async function addFood(hit: FoodHit, grams = 100, extra?: Partial<ComponentDraft>) {
    const data = await api<{ nutrition: Nutrition }>("/api/nutrition/lookup", {
      method: "POST",
      body: JSON.stringify({ fdcId: hit.fdcId, portionGrams: grams }),
    });
    setDrafts((current) => [
      ...current,
      {
        name: extra?.name || hit.description,
        identifiedName: extra?.identifiedName,
        identificationConf: extra?.identificationConf,
        portionGrams: grams,
        portionSource: extra?.portionSource || "user",
        fdcId: hit.fdcId,
        fdcDescription: hit.description,
        nutrition: data.nutrition,
        nutritionSource: "USDA FoodData Central",
        userConfirmed: true,
      },
    ]);
  }

  async function onPhoto(file: File) {
    setError("");
    setIdentifyNote("");
    const form = new FormData();
    form.set("photo", file);
    try {
      const data = await api<{ items: Array<{ name: string; estimatedGrams: number | null; confidence: number; notes: string }>; uncertainty: string }>(
        "/api/nutrition/identify",
        { method: "POST", body: form },
      );
      setIdentifyNote(data.uncertainty);
      for (const item of data.items) {
        const searchData = await api<{ foods: FoodHit[] }>(`/api/nutrition/search?q=${encodeURIComponent(item.name)}`);
        if (searchData.foods[0]) {
          await addFood(searchData.foods[0], item.estimatedGrams || 100, {
            name: item.name,
            identifiedName: item.name,
            identificationConf: item.confidence,
            portionSource: item.estimatedGrams ? "ai-estimate" : "user",
          });
        } else {
          setDrafts((current) => [
            ...current,
            {
              name: item.name,
              identifiedName: item.name,
              identificationConf: item.confidence,
              portionGrams: item.estimatedGrams || 100,
              portionSource: "ai-estimate",
            },
          ]);
        }
      }
    } catch (err) {
      const typed = err as Error & { unavailable?: boolean; envVar?: string };
      setError(typed.unavailable ? `${typed.message} You can still search USDA foods manually.` : typed.message);
    }
  }

  async function saveMeal() {
    setError("");
    try {
      await api("/api/meals", {
        method: "POST",
        body: JSON.stringify({
          title,
          confirmed: true,
          components: drafts.map((draft) => ({
            ...draft,
            userConfirmed: true,
          })),
        }),
      });
      setDrafts([]);
      setMessage("Meal saved.");
      await loadMeals();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save meal");
    }
  }

  async function ask() {
    setAnswer("");
    setError("");
    try {
      const data = await api<{ answer: string }>("/api/nutrition/assist", {
        method: "POST",
        body: JSON.stringify({ question }),
      });
      setAnswer(data.answer);
    } catch (err) {
      const typed = err as Error & { unavailable?: boolean };
      setError(typed.message);
    }
  }

  return (
    <div className="grid gap-4">
      <PageHeader title="Nutrition" subtitle="Identify foods, confirm portions, and attach USDA FoodData Central values. AI does not invent nutrition numbers." />
      {status && !status.ai.available ? (
        <Banner tone="warn">Meal photo identification and the nutrition assistant need {status.ai.envVar}. USDA search and manual logging still work.</Banner>
      ) : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Meal photo</h2>
          <p className="muted mt-1 text-sm">Take or upload a photo. Components are listed separately so you can correct them.</p>
          <input className="mt-3 block w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(e) => e.target.files?.[0] && onPhoto(e.target.files[0])} />
          {identifyNote ? <p className="muted mt-2 text-sm">{identifyNote}</p> : null}
        </Card>
        <Card>
          <h2 className="font-semibold">USDA food search</h2>
          <div className="mt-3 flex gap-2">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="chicken breast, rice, broccoli" />
            <Button onClick={search}>Search</Button>
          </div>
          <ul className="mt-3 grid gap-2">
            {hits.map((hit) => (
              <li key={hit.fdcId} className="flex items-center justify-between gap-2 rounded-2xl border border-white/8 px-3 py-2 text-sm">
                <span>{hit.description}</span>
                <Button variant="secondary" onClick={() => addFood(hit)}>Add 100 g</Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <h2 className="font-semibold">Confirm this meal</h2>
        <Input className="mt-3" value={title} onChange={(e) => setTitle(e.target.value)} />
        {drafts.length ? (
          <ul className="mt-3 grid gap-3">
            {drafts.map((draft, index) => (
              <li key={`${draft.name}-${index}`} className="rounded-2xl border border-white/8 p-3">
                <div className="grid gap-2 sm:grid-cols-[1fr_120px_auto]">
                  <Input value={draft.name} onChange={(e) => setDrafts(drafts.map((item, i) => (i === index ? { ...item, name: e.target.value } : item)))} />
                  <Input
                    type="number"
                    value={draft.portionGrams}
                    onChange={async (e) => {
                      const grams = Number(e.target.value);
                      if (draft.fdcId) {
                        const data = await api<{ nutrition: Nutrition }>("/api/nutrition/lookup", {
                          method: "POST",
                          body: JSON.stringify({ fdcId: draft.fdcId, portionGrams: grams }),
                        });
                        setDrafts(drafts.map((item, i) => (i === index ? { ...item, portionGrams: grams, portionSource: "user", nutrition: data.nutrition } : item)));
                      } else {
                        setDrafts(drafts.map((item, i) => (i === index ? { ...item, portionGrams: grams, portionSource: "user" } : item)));
                      }
                    }}
                  />
                  <Button variant="danger" onClick={() => setDrafts(drafts.filter((_, i) => i !== index))}>Remove</Button>
                </div>
                <p className="muted mt-2 text-xs">
                  Identification: {draft.identifiedName || "manual"} {draft.identificationConf != null ? `· confidence ${Math.round(draft.identificationConf * 100)}%` : ""} · portion source: {draft.portionSource}
                </p>
                {draft.nutrition ? (
                  <p className="mt-2 text-sm">
                    USDA {draft.nutrition.description}: {Object.values(draft.nutrition.forPortion).slice(0, 6).map((item) => `${item.label} ${item.value}${item.unit}`).join(" · ")}
                  </p>
                ) : (
                  <p className="muted mt-2 text-sm">No USDA match yet. Search and add the correct food before saving if you want nutrition values.</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted mt-3 text-sm">Add foods from search or a photo, then save.</p>
        )}
        <Button className="mt-4" onClick={saveMeal} disabled={!drafts.length}>Save confirmed meal</Button>
      </Card>

      <Card>
        <h2 className="font-semibold">Nutrition assistant</h2>
        <p className="muted mt-1 text-sm">Balanced meal ideas that respect your profile. No medical claims. Uses saved meals only.</p>
        <div className="mt-3 flex gap-2">
          <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Suggest a balanced dinner with rice and vegetables" />
          <Button onClick={ask}>Ask</Button>
        </div>
        {answer ? <p className="mt-3 whitespace-pre-wrap text-sm">{answer}</p> : null}
      </Card>

      <Card>
        <h2 className="font-semibold">Meal history</h2>
        {meals.length ? (
          <ul className="mt-3 grid gap-2">
            {meals.map((meal) => (
              <li key={meal.id} className="rounded-2xl border border-white/8 px-3 py-2">
                <div className="flex justify-between gap-2">
                  <span>{meal.title}</span>
                  <Button variant="danger" onClick={async () => { await api(`/api/meals/${meal.id}`, { method: "DELETE" }); await loadMeals(); }}>Delete</Button>
                </div>
                <div className="muted text-xs">{new Date(meal.eatenAt).toLocaleString()}</div>
                <div className="mt-1 text-sm">{meal.components.map((component) => `${component.name} (${component.portionGrams} g)`).join(", ")}</div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3"><EmptyState title="No meals yet" body="Search USDA foods or confirm a photo identification to start a history." /></div>
        )}
      </Card>
    </div>
  );
}
