"use client";

import { useEffect, useState } from "react";
import { Banner, Card, PageHeader } from "@/components/ui";
import { ProfileForm, type ProfileValues } from "@/components/ProfileForm";
import { api } from "@/lib/client";

export default function ProfilePage() {
  const [initial, setInitial] = useState<ProfileValues | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api<{ profile: ProfileValues | null }>("/api/profile").then((data) => {
      if (!data.profile) return;
      setInitial({
        displayName: data.profile.displayName || "",
        age: data.profile.age ?? null,
        ageRange: data.profile.ageRange ?? null,
        fitnessExperience: data.profile.fitnessExperience || "beginner",
        exercisePreferences: data.profile.exercisePreferences || [],
        availableEquipment: data.profile.availableEquipment || [],
        trainingDays: data.profile.trainingDays || [],
        trainingAvailability: data.profile.trainingAvailability || "",
        limitations: data.profile.limitations || "",
        dietaryPreferences: data.profile.dietaryPreferences || [],
        foodAllergies: data.profile.foodAllergies || [],
        accessibilityPrefs: data.profile.accessibilityPrefs || [],
      });
    });
  }, []);

  return (
    <div>
      <PageHeader title="Profile and settings" subtitle="Update training, equipment, food preferences, and accessibility choices." />
      {saved ? <div className="mb-4"><Banner tone="ok">Profile saved.</Banner></div> : null}
      <Card>
        {initial ? (
          <ProfileForm
            initial={initial}
            submitLabel="Save profile"
            onSaved={() => {
              setSaved(true);
            }}
          />
        ) : (
          <p className="muted">Loading profile…</p>
        )}
      </Card>
    </div>
  );
}
