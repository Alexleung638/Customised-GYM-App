# Aether Gym

A functional gym and fitness companion: accounts, workout logging, weekly planning, USDA nutrition lookup, meal photos, pose-based video analysis, live camera feedback, progress charts, and an AI assistant.

This is an application with persistent storage and real integrations. It does not invent nutrition numbers, workout history, or pose measurements.

## Run locally

```bash
cp .env.example .env
# set SESSION_SECRET to a long random string
npm install
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Production:

```bash
npm run build
npm start
```

The HTTP server binds to `0.0.0.0` and uses `PORT` when provided.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | SQLite path, default `file:../data/gym.db` |
| `SESSION_SECRET` | yes | Signs the httpOnly session cookie |
| `USDA_FDC_API_KEY` | optional | Live USDA FoodData Central API. The app also ships a compact extract of official Foundation and SR Legacy foods so lookup still works if the API key is missing or rate-limited. Get a key at https://fdc.nal.usda.gov/api-key-signup.html |
| `OPENAI_API_KEY` | for AI features | Meal photo identification, exercise identification, nutrition assistant, fitness assistant |
| `OPENAI_BASE_URL` | no | Defaults to `https://api.openai.com/v1` |
| `OPENAI_MODEL` | no | Chat model, default `gpt-4o-mini` |
| `OPENAI_VISION_MODEL` | no | Vision model, default `gpt-4o-mini` |

If `OPENAI_API_KEY` is missing, those AI features show an unavailable state. Workout logging, planning, USDA search, pose analysis, live camera, and analytics still work.

Do not commit `.env` or API keys.

## What is implemented

- Register, sign in, onboarding, profile, and per-user data isolation
- Dashboard from saved workouts, meals, plans, and analyses
- Exercise library, workout sessions, sets, reps, load, edit, delete, history
- Weekly planner generated from profile, equipment, training days, limitations, and recent history
- USDA FoodData Central search and portion lookup, using a bundled official Foundation/SR Legacy extract and the live API when available
- Meal photo upload with AI identification when a vision key is present; otherwise manual confirmation
- Front and side video upload, MediaPipe pose tracking, joint angles with confidence, trajectories, playback controls
- Live camera pose overlay, estimated rep counts, and framing cues
- Weekly and monthly charts from completed sessions
- Assistant that receives only the signed-in user's records, when `OPENAI_API_KEY` is set

## Honesty and safety

- Nutrition values come from USDA FoodData Central after a food is matched. AI identification and portion guesses are labelled separately and can be corrected.
- Pose angles, reps, and trajectories are estimates from 2D video. The app does not report metres per second or watts without calibration.
- No injury diagnosis, no arbitrary overall score, no PDF reports.
- Minors do not get calorie-deficit, weight-loss, or restrictive meal guidance.
- Camera frames for live sessions stay in the browser and are not stored.

## AI integrations

**Meal photo identification** sends the uploaded image to the configured vision model. Expected result: separate food components with optional gram estimates and confidence. Failures return an error. Without a key the UI asks you to search USDA manually.

**Exercise identification** can send a video frame to the vision model. You can always correct the exercise yourself.

**Nutrition assistant and fitness assistant** send the question plus the signed-in user's profile and saved records. They must not invent history. Without a key the endpoints return 503.

**Pose analysis** uses MediaPipe Pose Landmarker in the browser. No server API key is required. Low landmark confidence produces an insufficient-video message instead of guessed measurements.

## Data

SQLite database: `data/gym.db`  
Uploads: `data/uploads/<userId>/`

Users can delete meals, videos, analyses, and chat history. Protected API routes require a session cookie and check ownership.

## Tests

With the app running:

```bash
npm run test:api
```
