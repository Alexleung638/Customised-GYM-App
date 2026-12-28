import usdaDataset from "@/data/usda-foods.json";

const NUTRIENT_MAP: Record<number, { key: string; label: string; unit: string }> = {
  1008: { key: "energyKcal", label: "Energy", unit: "kcal" },
  1003: { key: "proteinG", label: "Protein", unit: "g" },
  1005: { key: "carbsG", label: "Carbohydrate", unit: "g" },
  1004: { key: "fatG", label: "Fat", unit: "g" },
  1079: { key: "fiberG", label: "Fibre", unit: "g" },
  2000: { key: "sugarsG", label: "Sugars", unit: "g" },
  1093: { key: "sodiumMg", label: "Sodium", unit: "mg" },
  1087: { key: "calciumMg", label: "Calcium", unit: "mg" },
  1089: { key: "ironMg", label: "Iron", unit: "mg" },
  1092: { key: "potassiumMg", label: "Potassium", unit: "mg" },
  1162: { key: "vitaminCMg", label: "Vitamin C", unit: "mg" },
  1106: { key: "vitaminAUg", label: "Vitamin A", unit: "µg" },
  1114: { key: "vitaminDUg", label: "Vitamin D", unit: "µg" },
};

type LocalFood = {
  fdcId: number;
  description: string;
  dataType: string;
  nutrients: Record<string, number>;
  portions: Array<{ description: string; gramWeight: number }>;
};

const LOCAL_FOODS = (usdaDataset as { foods: LocalFood[] }).foods;

export type NutritionValues = {
  per100g: Record<string, { label: string; unit: string; value: number }>;
  forPortion: Record<string, { label: string; unit: string; value: number }>;
  portionGrams: number;
  source: "USDA FoodData Central";
  fdcId: number;
  description: string;
  dataType?: string;
  retrievedAt: string;
  lookup: "local-usda-dataset" | "usda-api";
};

function apiKey() {
  return process.env.USDA_FDC_API_KEY?.trim() || "";
}

export function usdaConfigured() {
  return LOCAL_FOODS.length > 0 || Boolean(apiKey());
}

function nutrientsFromMap(map: Record<string, number>) {
  const per100g: NutritionValues["per100g"] = {};
  for (const [id, amount] of Object.entries(map)) {
    const meta = NUTRIENT_MAP[Number(id)];
    if (!meta || typeof amount !== "number") continue;
    per100g[meta.key] = { label: meta.label, unit: meta.unit, value: amount };
  }
  return per100g;
}

export function scaleNutrition(
  per100g: NutritionValues["per100g"],
  portionGrams: number,
): NutritionValues["forPortion"] {
  const factor = portionGrams / 100;
  const scaled: NutritionValues["forPortion"] = {};
  for (const [key, item] of Object.entries(per100g)) {
    scaled[key] = {
      ...item,
      value: Math.round(item.value * factor * 100) / 100,
    };
  }
  return scaled;
}

function scoreFood(description: string, tokens: string[]) {
  const text = description.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (text.includes(token)) score += 3;
    if (text.startsWith(token)) score += 2;
  }
  if (tokens.every((token) => text.includes(token))) score += 8;
  if (/\b(raw|cooked|boiled|roasted|grilled)\b/.test(text)) score += 1.5;
  if (/\b(roll|restaurant|baby food|breaded|fried|flour|imitation)\b/.test(text)) score -= 4;
  score -= Math.min(description.length / 80, 3);
  return score;
}

function searchLocal(query: string) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  return LOCAL_FOODS
    .map((food) => ({ food, score: scoreFood(food.description, tokens) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((row) => ({
      fdcId: row.food.fdcId,
      description: row.food.description,
      dataType: row.food.dataType,
    }));
}

async function usdaFetch(path: string, init?: RequestInit) {
  const key = apiKey();
  if (!key) throw new Error("USDA API key is not configured");
  const url = new URL(`https://api.nal.usda.gov/fdc/v1${path}`);
  url.searchParams.set("api_key", key);
  const response = await fetch(url, init);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`USDA FoodData Central request failed (${response.status}): ${text.slice(0, 240)}`);
  }
  return response.json();
}

export async function searchFoods(query: string) {
  const local = searchLocal(query);
  if (local.length) return local;

  try {
    const data = (await usdaFetch("/foods/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        pageSize: 12,
        dataType: ["Foundation", "SR Legacy", "Survey (FNDDS)"],
      }),
    })) as { foods?: Array<{ fdcId: number; description: string; dataType?: string }> };
    return (data.foods || []).map((food) => ({
      fdcId: food.fdcId,
      description: food.description,
      dataType: food.dataType || "",
    }));
  } catch (error) {
    if (local.length) return local;
    throw error;
  }
}

function extractApiNutrients(food: {
  foodNutrients?: Array<{
    nutrient?: { id?: number };
    nutrientId?: number;
    amount?: number;
    value?: number;
  }>;
}) {
  const per100g: NutritionValues["per100g"] = {};
  for (const row of food.foodNutrients || []) {
    const id = row.nutrient?.id ?? row.nutrientId;
    if (!id || !NUTRIENT_MAP[id]) continue;
    const amount = row.amount ?? row.value;
    if (typeof amount !== "number" || Number.isNaN(amount)) continue;
    const meta = NUTRIENT_MAP[id];
    per100g[meta.key] = { label: meta.label, unit: meta.unit, value: amount };
  }
  return per100g;
}

function fromLocal(food: LocalFood, portionGrams: number): NutritionValues {
  const per100g = nutrientsFromMap(food.nutrients);
  if (!per100g.proteinG && !per100g.carbsG && !per100g.fatG && !per100g.energyKcal) {
    throw new Error("This USDA food does not include reliable macronutrient values");
  }
  return {
    per100g,
    forPortion: scaleNutrition(per100g, portionGrams),
    portionGrams,
    source: "USDA FoodData Central",
    fdcId: food.fdcId,
    description: food.description,
    dataType: food.dataType,
    retrievedAt: new Date().toISOString(),
    lookup: "local-usda-dataset",
  };
}

export async function getFoodNutrition(fdcId: number, portionGrams: number): Promise<NutritionValues> {
  const local = LOCAL_FOODS.find((food) => food.fdcId === fdcId);
  if (local) return fromLocal(local, portionGrams);

  const food = (await usdaFetch(`/food/${fdcId}`)) as {
    fdcId: number;
    description: string;
    dataType?: string;
    foodNutrients?: Array<{
      nutrient?: { id?: number };
      nutrientId?: number;
      amount?: number;
      value?: number;
    }>;
  };
  const per100g = extractApiNutrients(food);
  if (!per100g.proteinG && !per100g.carbsG && !per100g.fatG && !per100g.energyKcal) {
    throw new Error("USDA returned this food without reliable macronutrient values");
  }
  return {
    per100g,
    forPortion: scaleNutrition(per100g, portionGrams),
    portionGrams,
    source: "USDA FoodData Central",
    fdcId: food.fdcId,
    description: food.description,
    dataType: food.dataType,
    retrievedAt: new Date().toISOString(),
    lookup: "usda-api",
  };
}
