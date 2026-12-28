import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const exercises = [
  { slug: "barbell-back-squat", name: "Barbell Back Squat", category: "strength", muscleGroup: "legs", equipment: "barbell", description: "A squat with the bar on the upper back.", cues: ["Brace before you descend", "Keep the whole foot on the floor", "Stand tall at the top"], isCompound: true, analysisKey: "squat" },
  { slug: "goblet-squat", name: "Goblet Squat", category: "strength", muscleGroup: "legs", equipment: "dumbbell", description: "A squat holding a dumbbell at the chest.", cues: ["Hold the weight close", "Sit between the hips", "Keep the chest proud"], isCompound: true, analysisKey: "squat" },
  { slug: "bodyweight-squat", name: "Bodyweight Squat", category: "strength", muscleGroup: "legs", equipment: "bodyweight", description: "A squat using only body weight.", cues: ["Feet about shoulder width", "Knees track over toes", "Control the descent"], isCompound: true, analysisKey: "squat" },
  { slug: "conventional-deadlift", name: "Conventional Deadlift", category: "strength", muscleGroup: "posterior", equipment: "barbell", description: "A hip hinge that lifts a bar from the floor.", cues: ["Bar close to the legs", "Hinge at the hips", "Stand tall without leaning back"], isCompound: true, analysisKey: "deadlift" },
  { slug: "romanian-deadlift", name: "Romanian Deadlift", category: "strength", muscleGroup: "posterior", equipment: "barbell", description: "A hip hinge with a soft knee bend.", cues: ["Push the hips back", "Keep the bar close", "Stop when the hamstrings limit the hinge"], isCompound: true, analysisKey: "deadlift" },
  { slug: "dumbbell-rdl", name: "Dumbbell Romanian Deadlift", category: "strength", muscleGroup: "posterior", equipment: "dumbbell", description: "A hip hinge holding dumbbells.", cues: ["Soft knees", "Hips travel back", "Neutral spine"], isCompound: true, analysisKey: "deadlift" },
  { slug: "barbell-bench-press", name: "Barbell Bench Press", category: "strength", muscleGroup: "chest", equipment: "barbell", description: "A press from a bench with a barbell.", cues: ["Feet planted", "Lower with control", "Press the bar over the shoulders"], isCompound: true, analysisKey: "bench-press" },
  { slug: "dumbbell-bench-press", name: "Dumbbell Bench Press", category: "strength", muscleGroup: "chest", equipment: "dumbbell", description: "A bench press using dumbbells.", cues: ["Wrists stacked over elbows", "Lower to a comfortable depth", "Press up without bouncing"], isCompound: true, analysisKey: "bench-press" },
  { slug: "push-up", name: "Push-up", category: "strength", muscleGroup: "chest", equipment: "bodyweight", description: "A horizontal press from the floor.", cues: ["Body in one line", "Lower the chest with control", "Press the floor away"], isCompound: true, analysisKey: "push-up" },
  { slug: "incline-push-up", name: "Incline Push-up", category: "strength", muscleGroup: "chest", equipment: "bodyweight", description: "A push-up with hands elevated.", cues: ["Keep a straight line", "Use a stable surface", "Full comfortable range"], isCompound: true, analysisKey: "push-up" },
  { slug: "overhead-press", name: "Barbell Overhead Press", category: "strength", muscleGroup: "shoulders", equipment: "barbell", description: "A standing press of a barbell overhead.", cues: ["Brace the trunk", "Press the bar slightly back as it clears the face", "Finish with the bar over the mid-foot"], isCompound: true, analysisKey: "shoulder-press" },
  { slug: "dumbbell-shoulder-press", name: "Dumbbell Shoulder Press", category: "strength", muscleGroup: "shoulders", equipment: "dumbbell", description: "A seated or standing dumbbell press overhead.", cues: ["Start at shoulder height", "Press without excessive lean", "Lower with control"], isCompound: true, analysisKey: "shoulder-press" },
  { slug: "lateral-raise", name: "Dumbbell Lateral Raise", category: "strength", muscleGroup: "shoulders", equipment: "dumbbell", description: "Raises the arms out to the sides.", cues: ["Soft elbows", "Lift to about shoulder height", "Avoid swinging"], isCompound: false, analysisKey: "lateral-raise" },
  { slug: "barbell-row", name: "Barbell Bent-over Row", category: "strength", muscleGroup: "back", equipment: "barbell", description: "A row with a hinged torso.", cues: ["Hinge and brace", "Pull toward the lower ribs", "Lower with control"], isCompound: true, analysisKey: "row" },
  { slug: "dumbbell-row", name: "Single-arm Dumbbell Row", category: "strength", muscleGroup: "back", equipment: "dumbbell", description: "A supported one-arm row.", cues: ["Support the free hand", "Pull the elbow back", "Keep the torso quiet"], isCompound: true, analysisKey: "row" },
  { slug: "seated-cable-row", name: "Seated Cable Row", category: "strength", muscleGroup: "back", equipment: "cable", description: "A seated horizontal pull.", cues: ["Tall chest", "Pull to the lower ribs", "Do not yank with the lower back"], isCompound: true, analysisKey: "row" },
  { slug: "lat-pulldown", name: "Lat Pulldown", category: "strength", muscleGroup: "back", equipment: "cable", description: "A vertical pull to the upper chest.", cues: ["Slight lean", "Pull elbows down", "Control the return"], isCompound: true, analysisKey: "row" },
  { slug: "pull-up", name: "Pull-up", category: "strength", muscleGroup: "back", equipment: "bodyweight", description: "A vertical pull from a bar.", cues: ["Start from a hang you can control", "Pull the chest toward the bar", "Lower fully if comfortable"], isCompound: true, analysisKey: "row" },
  { slug: "dumbbell-curl", name: "Dumbbell Biceps Curl", category: "strength", muscleGroup: "arms", equipment: "dumbbell", description: "An elbow flexion curl.", cues: ["Elbows stay near the sides", "Lift without swinging", "Lower fully"], isCompound: false, analysisKey: "curl" },
  { slug: "barbell-curl", name: "Barbell Curl", category: "strength", muscleGroup: "arms", equipment: "barbell", description: "A two-hand biceps curl.", cues: ["Stand tall", "Keep elbows quiet", "Control the lowering"], isCompound: false, analysisKey: "curl" },
  { slug: "triceps-pushdown", name: "Cable Triceps Pushdown", category: "strength", muscleGroup: "arms", equipment: "cable", description: "Elbow extension against a cable.", cues: ["Elbows pinned", "Extend fully", "Return with control"], isCompound: false, analysisKey: null },
  { slug: "forward-lunge", name: "Forward Lunge", category: "strength", muscleGroup: "legs", equipment: "bodyweight", description: "A split stance step and lower.", cues: ["Step far enough to lower comfortably", "Front knee tracks over the foot", "Push back to stand"], isCompound: true, analysisKey: "lunge" },
  { slug: "reverse-lunge", name: "Reverse Lunge", category: "strength", muscleGroup: "legs", equipment: "bodyweight", description: "A lunge stepping backward.", cues: ["Step back softly", "Lower with control", "Drive through the front foot"], isCompound: true, analysisKey: "lunge" },
  { slug: "walking-lunge", name: "Walking Lunge", category: "strength", muscleGroup: "legs", equipment: "dumbbell", description: "Alternating lunges while moving forward.", cues: ["Short controlled steps", "Upright torso", "Stable front foot"], isCompound: true, analysisKey: "lunge" },
  { slug: "split-squat", name: "Split Squat", category: "strength", muscleGroup: "legs", equipment: "bodyweight", description: "A stationary split-stance squat.", cues: ["Even pressure through the front foot", "Lower straight down", "Keep hips square"], isCompound: true, analysisKey: "lunge" },
  { slug: "hip-thrust", name: "Barbell Hip Thrust", category: "strength", muscleGroup: "posterior", equipment: "barbell", description: "A hip extension from a bench.", cues: ["Chin tucked", "Drive through the heels", "Pause at the top"], isCompound: true, analysisKey: null },
  { slug: "glute-bridge", name: "Glute Bridge", category: "strength", muscleGroup: "posterior", equipment: "bodyweight", description: "A floor hip extension.", cues: ["Ribs down", "Squeeze at the top", "Lower with control"], isCompound: false, analysisKey: null },
  { slug: "leg-press", name: "Leg Press", category: "strength", muscleGroup: "legs", equipment: "machine", description: "A machine squat pattern.", cues: ["Feet fully on the platform", "Lower to a comfortable depth", "Do not lock out aggressively"], isCompound: true, analysisKey: null },
  { slug: "leg-curl", name: "Lying Leg Curl", category: "strength", muscleGroup: "legs", equipment: "machine", description: "Knee flexion on a machine.", cues: ["Hips stay down", "Curl with control", "Avoid swinging"], isCompound: false, analysisKey: null },
  { slug: "leg-extension", name: "Leg Extension", category: "strength", muscleGroup: "legs", equipment: "machine", description: "Knee extension on a machine.", cues: ["Control the lift", "Pause briefly", "Lower slowly"], isCompound: false, analysisKey: null },
  { slug: "calf-raise", name: "Standing Calf Raise", category: "strength", muscleGroup: "legs", equipment: "machine", description: "Ankle plantarflexion.", cues: ["Full comfortable stretch", "Rise onto the balls of the feet", "Lower slowly"], isCompound: false, analysisKey: null },
  { slug: "plank", name: "Front Plank", category: "core", muscleGroup: "core", equipment: "bodyweight", description: "An isometric trunk brace.", cues: ["Elbows under shoulders", "Long line from head to heels", "Breathe steadily"], isCompound: false, analysisKey: null },
  { slug: "dead-bug", name: "Dead Bug", category: "core", muscleGroup: "core", equipment: "bodyweight", description: "Alternating limb reaches while bracing.", cues: ["Low back stays quiet", "Move slowly", "Exhale as you reach"], isCompound: false, analysisKey: null },
  { slug: "bird-dog", name: "Bird Dog", category: "core", muscleGroup: "core", equipment: "bodyweight", description: "Opposite arm and leg reach from all fours.", cues: ["Hips stay level", "Reach long", "Pause briefly"], isCompound: false, analysisKey: null },
  { slug: "farmer-carry", name: "Farmer Carry", category: "strength", muscleGroup: "full-body", equipment: "dumbbell", description: "A loaded walk.", cues: ["Tall posture", "Short steady steps", "Shoulders packed"], isCompound: true, analysisKey: null },
  { slug: "face-pull", name: "Cable Face Pull", category: "strength", muscleGroup: "shoulders", equipment: "cable", description: "A pull toward the face for upper back and rear shoulders.", cues: ["Pull toward eye level", "Rotate so hands finish beside the ears", "Control the return"], isCompound: false, analysisKey: null },
  { slug: "band-pull-apart", name: "Band Pull-apart", category: "mobility", muscleGroup: "shoulders", equipment: "band", description: "A band pull for upper-back activation.", cues: ["Arms long", "Squeeze the shoulder blades", "No shrugging"], isCompound: false, analysisKey: null },
  { slug: "worlds-greatest-stretch", name: "World's Greatest Stretch", category: "mobility", muscleGroup: "full-body", equipment: "bodyweight", description: "A lunge with rotation used as a warm-up.", cues: ["Move slowly", "Breathe into the stretch", "Stay within a comfortable range"], isCompound: false, analysisKey: null },
  { slug: "cat-cow", name: "Cat-Cow", category: "mobility", muscleGroup: "core", equipment: "bodyweight", description: "Gentle spinal flexion and extension.", cues: ["Move with the breath", "Keep the motion easy", "No forcing end range"], isCompound: false, analysisKey: null },
  { slug: "jumping-jack", name: "Jumping Jack", category: "conditioning", muscleGroup: "full-body", equipment: "bodyweight", description: "A simple full-body warm-up.", cues: ["Land softly", "Keep a steady rhythm", "Stop if form breaks down"], isCompound: false, analysisKey: null },
  { slug: "bike", name: "Stationary Bike", category: "conditioning", muscleGroup: "legs", equipment: "machine", description: "Easy to moderate cycling.", cues: ["Comfortable seat height", "Smooth cadence", "Keep breathing conversational if warming up"], isCompound: false, analysisKey: null },
  { slug: "incline-dumbbell-press", name: "Incline Dumbbell Press", category: "strength", muscleGroup: "chest", equipment: "dumbbell", description: "A press on an incline bench.", cues: ["Shoulder blades set", "Lower with control", "Press without flaring excessively"], isCompound: true, analysisKey: "bench-press" },
  { slug: "chest-supported-row", name: "Chest-supported Row", category: "strength", muscleGroup: "back", equipment: "dumbbell", description: "A row with the chest supported.", cues: ["Chest stays on the pad", "Pull elbows back", "Pause briefly"], isCompound: true, analysisKey: "row" },
  { slug: "step-up", name: "Step-up", category: "strength", muscleGroup: "legs", equipment: "bodyweight", description: "Stepping onto a stable box or bench.", cues: ["Whole foot on the step", "Drive through the top leg", "Control the descent"], isCompound: true, analysisKey: "lunge" },
  { slug: "hip-hinge-dowel", name: "Dowel Hip Hinge", category: "mobility", muscleGroup: "posterior", equipment: "bodyweight", description: "A practice hinge for deadlift patterning.", cues: ["Hips back", "Soft knees", "Neutral spine"], isCompound: false, analysisKey: "deadlift" },
];

async function main() {
  for (const exercise of exercises) {
    await prisma.exercise.upsert({
      where: { slug: exercise.slug },
      update: {
        name: exercise.name,
        category: exercise.category,
        muscleGroup: exercise.muscleGroup,
        equipment: exercise.equipment,
        description: exercise.description,
        cues: JSON.stringify(exercise.cues),
        isCompound: exercise.isCompound,
        analysisKey: exercise.analysisKey,
      },
      create: {
        ...exercise,
        cues: JSON.stringify(exercise.cues),
      },
    });
  }
  console.log(`Seeded ${exercises.length} exercises`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
