const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";

type Jar = { cookie: string };

async function request(path: string, init: RequestInit = {}, jar?: Jar) {
  const headers = new Headers(init.headers);
  if (jar?.cookie) headers.set("cookie", jar.cookie);
  if (init.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(`${BASE}${path}`, { ...init, headers });
  const setCookie = response.headers.get("set-cookie");
  if (jar && setCookie) jar.cookie = setCookie.split(";")[0];
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

async function register(email: string, name: string) {
  const jar: Jar = { cookie: "" };
  const { response, data } = await request(
    "/api/auth/register",
    { method: "POST", body: JSON.stringify({ email, password: "password123", displayName: name }) },
    jar,
  );
  assert(response.ok, `register failed for ${email}: ${JSON.stringify(data)}`);
  return jar;
}

async function onboard(jar: Jar, extras: Record<string, unknown> = {}) {
  const { response, data } = await request(
    "/api/profile",
    {
      method: "PUT",
      body: JSON.stringify({
        displayName: "Tester",
        age: 28,
        ageRange: "25-34",
        fitnessExperience: "beginner",
        exercisePreferences: ["strength"],
        availableEquipment: ["dumbbell", "bodyweight"],
        trainingDays: ["Monday", "Wednesday", "Friday"],
        trainingAvailability: "Evenings",
        limitations: "",
        dietaryPreferences: ["none"],
        foodAllergies: [],
        accessibilityPrefs: [],
        onboardingComplete: true,
        ...extras,
      }),
    },
    jar,
  );
  assert(response.ok, `onboarding failed: ${JSON.stringify(data)}`);
}

async function main() {
  const health = await request("/api/health");
  assert(health.response.ok, "health check failed");

  const stamp = Date.now();
  const userA = await register(`a${stamp}@example.com`, "Alex");
  const userB = await register(`b${stamp}@example.com`, "Blair");
  await onboard(userA);
  await onboard(userB, { age: 16, ageRange: "13-17", displayName: "Minor User" });

  const meA = await request("/api/auth/me", {}, userA);
  assert(meA.data.profile.displayName === "Tester", "profile A mismatch");

  const exercises = await request("/api/exercises?q=squat", {}, userA);
  assert(exercises.data.exercises.length > 0, "exercise search failed");
  const squat = exercises.data.exercises[0];

  const created = await request("/api/workouts", { method: "POST", body: JSON.stringify({ title: "Test session" }) }, userA);
  assert(created.response.ok, "create workout failed");
  const sessionId = created.data.session.id;

  const stolen = await request(`/api/workouts/${sessionId}`, {}, userB);
  assert(stolen.response.status === 404, "user B should not read user A workout");

  const added = await request(
    `/api/workouts/${sessionId}/items`,
    { method: "POST", body: JSON.stringify({ exerciseId: squat.id }) },
    userA,
  );
  assert(added.response.ok, "add exercise failed");
  const setId = added.data.session.items[0].sets[0].id;
  const logged = await request(
    `/api/workouts/sets/${setId}`,
    { method: "PATCH", body: JSON.stringify({ reps: 10, weightKg: 20, completed: true }) },
    userA,
  );
  assert(logged.data.session.items[0].sets[0].reps === 10, "set log failed");

  const completed = await request(
    `/api/workouts/${sessionId}`,
    { method: "PATCH", body: JSON.stringify({ status: "completed" }) },
    userA,
  );
  assert(completed.data.session.status === "completed", "complete workout failed");

  const plan = await request("/api/planner", { method: "POST" }, userA);
  assert(plan.response.ok && plan.data.plan.days.length === 7, "planner failed");

  const foods = await request("/api/nutrition/search?q=chicken%20breast", {}, userA);
  assert(foods.response.ok && foods.data.foods.length > 0, `USDA search failed: ${JSON.stringify(foods.data)}`);
  const lookup = await request(
    "/api/nutrition/lookup",
    { method: "POST", body: JSON.stringify({ fdcId: foods.data.foods[0].fdcId, portionGrams: 150 }) },
    userA,
  );
  assert(lookup.response.ok && lookup.data.nutrition.source === "USDA FoodData Central", "USDA lookup failed");
  assert(lookup.data.nutrition.forPortion.proteinG, "protein missing from USDA lookup");

  const meal = await request(
    "/api/meals",
    {
      method: "POST",
      body: JSON.stringify({
        title: "Chicken plate",
        confirmed: true,
        components: [
          {
            name: "Chicken breast",
            portionGrams: 150,
            fdcId: foods.data.foods[0].fdcId,
            fdcDescription: lookup.data.nutrition.description,
            nutrition: lookup.data.nutrition,
            nutritionSource: "USDA FoodData Central",
            userConfirmed: true,
          },
        ],
      }),
    },
    userA,
  );
  assert(meal.response.ok, "save meal failed");
  const stolenMeal = await request(`/api/meals/${meal.data.meal.id}`, {}, userB);
  assert(stolenMeal.response.status === 404, "user B should not read user A meal");

  const progress = await request("/api/progress", {}, userA);
  assert(progress.data.weekly.completedSessions >= 1, "progress did not include completed workout");

  const identify = await request("/api/nutrition/identify", { method: "POST", body: new FormData() }, userA);
  assert(identify.response.status === 503 || identify.response.status === 400, "identify should be unavailable or reject missing photo without a key");

  const assistant = await request("/api/assistant", { method: "POST", body: JSON.stringify({ message: "What did I train?" }) }, userA);
  if (!process.env.OPENAI_API_KEY) {
    assert(assistant.response.status === 503, "assistant should be unavailable without OPENAI_API_KEY");
  }

  const minor = await request("/api/auth/me", {}, userB);
  assert(minor.data.profile.isMinor === true, "minor flag not set");

  const dashboard = await request("/api/dashboard", {}, userA);
  assert(dashboard.data.recentSessions.length >= 1, "dashboard missing workout");
  assert(dashboard.data.recentMeals.length >= 1, "dashboard missing meal");

  console.log("All API checks passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
