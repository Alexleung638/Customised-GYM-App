"use client";

import { FormEvent, useMemo, useState } from "react";
import { Banner, Button, Chip, Input, Select, Textarea } from "@/components/ui";
import { api } from "@/lib/client";

const EXPERIENCE = ["beginner", "intermediate", "advanced"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const EQUIPMENT = ["bodyweight", "dumbbell", "barbell", "cable", "machine", "band", "full-gym"];
const PREFS = ["strength", "mobility", "conditioning", "full-body", "upper", "lower"];
const DIETS = ["none", "vegetarian", "vegan", "pescatarian", "halal", "kosher", "dairy-free", "gluten-free"];
const ACCESS = ["larger text", "reduced motion", "captions", "left-handed layout"];
const AGE_RANGES = ["13-17", "18-24", "25-34", "35-44", "45-54", "55+"];

export type ProfileValues = {
  displayName: string;
  age: number | null;
  ageRange: string | null;
  fitnessExperience: string;
  exercisePreferences: string[];
  availableEquipment: string[];
  trainingDays: string[];
  trainingAvailability: string;
  limitations: string;
  dietaryPreferences: string[];
  foodAllergies: string[];
  accessibilityPrefs: string[];
};

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function ProfileForm({
  initial,
  submitLabel,
  onSaved,
}: {
  initial: ProfileValues;
  submitLabel: string;
  onSaved: () => void;
}) {
  const [values, setValues] = useState(initial);
  const [allergyText, setAllergyText] = useState(initial.foodAllergies.join(", "));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const minor = useMemo(
    () => (values.age != null && values.age < 18) || values.ageRange === "13-17",
    [values.age, values.ageRange],
  );

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          ...values,
          foodAllergies: allergyText.split(",").map((item) => item.trim()).filter(Boolean),
          onboardingComplete: true,
        }),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={onSubmit}>
      <label className="grid gap-1 text-sm">Display name
        <Input value={values.displayName} onChange={(e) => setValues({ ...values, displayName: e.target.value })} required />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Age
          <Input
            type="number"
            min={13}
            max={100}
            value={values.age ?? ""}
            onChange={(e) => setValues({ ...values, age: e.target.value ? Number(e.target.value) : null })}
          />
        </label>
        <label className="grid gap-1 text-sm">Age range
          <Select value={values.ageRange ?? ""} onChange={(e) => setValues({ ...values, ageRange: e.target.value || null })}>
            <option value="">Optional if age is set</option>
            {AGE_RANGES.map((range) => <option key={range}>{range}</option>)}
          </Select>
        </label>
      </div>
      {minor ? (
        <Banner tone="warn">
          This account is treated as a minor. Calorie deficits, weight-loss targets, and restrictive meal plans stay off. Ask a qualified adult or professional for support when needed.
        </Banner>
      ) : null}
      <label className="grid gap-1 text-sm">Fitness experience
        <Select value={values.fitnessExperience} onChange={(e) => setValues({ ...values, fitnessExperience: e.target.value })}>
          {EXPERIENCE.map((item) => <option key={item}>{item}</option>)}
        </Select>
      </label>
      <div>
        <div className="mb-2 text-sm">Exercise preferences</div>
        <div className="flex flex-wrap gap-2">
          {PREFS.map((item) => (
            <Chip key={item} active={values.exercisePreferences.includes(item)} onClick={() => setValues({ ...values, exercisePreferences: toggle(values.exercisePreferences, item) })}>
              {item}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-2 text-sm">Available equipment</div>
        <div className="flex flex-wrap gap-2">
          {EQUIPMENT.map((item) => (
            <Chip key={item} active={values.availableEquipment.includes(item)} onClick={() => setValues({ ...values, availableEquipment: toggle(values.availableEquipment, item) })}>
              {item}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-2 text-sm">Training days</div>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((item) => (
            <Chip key={item} active={values.trainingDays.includes(item)} onClick={() => setValues({ ...values, trainingDays: toggle(values.trainingDays, item) })}>
              {item}
            </Chip>
          ))}
        </div>
      </div>
      <label className="grid gap-1 text-sm">Training availability
        <Input value={values.trainingAvailability} onChange={(e) => setValues({ ...values, trainingAvailability: e.target.value })} placeholder="Evenings, 45 minutes" />
      </label>
      <label className="grid gap-1 text-sm">Exercise limitations you choose to share
        <Textarea value={values.limitations} onChange={(e) => setValues({ ...values, limitations: e.target.value })} placeholder="Optional. Example: avoid overhead pressing for now." />
      </label>
      <div>
        <div className="mb-2 text-sm">Dietary preferences</div>
        <div className="flex flex-wrap gap-2">
          {DIETS.map((item) => (
            <Chip key={item} active={values.dietaryPreferences.includes(item)} onClick={() => setValues({ ...values, dietaryPreferences: toggle(values.dietaryPreferences, item) })}>
              {item}
            </Chip>
          ))}
        </div>
      </div>
      <label className="grid gap-1 text-sm">Food allergies
        <Input value={allergyText} onChange={(e) => setAllergyText(e.target.value)} placeholder="Comma separated, optional" />
      </label>
      <div>
        <div className="mb-2 text-sm">Accessibility preferences</div>
        <div className="flex flex-wrap gap-2">
          {ACCESS.map((item) => (
            <Chip key={item} active={values.accessibilityPrefs.includes(item)} onClick={() => setValues({ ...values, accessibilityPrefs: toggle(values.accessibilityPrefs, item) })}>
              {item}
            </Chip>
          ))}
        </div>
      </div>
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Button disabled={saving}>{saving ? "Saving…" : submitLabel}</Button>
    </form>
  );
}
