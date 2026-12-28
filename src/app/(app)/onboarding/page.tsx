"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, PageHeader } from "@/components/ui";
import { ProfileForm, type ProfileValues } from "@/components/ProfileForm";
import { api } from "@/lib/client";

export default function OnboardingPage() {
  const router = useRouter();
  const [initial, setInitial] = useState<ProfileValues | null>(null);

  useEffect(() => {
    api<{ profile: ProfileValues | null }>("/api/profile").then((data) => {
      setInitial({
        displayName: data.profile?.displayName || "",
        age: data.profile?.age ?? null,
        ageRange: data.profile?.ageRange ?? null,
        fitnessExperience: data.profile?.fitnessExperience || "beginner",
        exercisePreferences: data.profile?.exercisePreferences?.length ? data.profile.exercisePreferences : ["strength"],
        availableEquipment: data.profile?.availableEquipment?.length ? data.profile.availableEquipment : ["bodyweight"],
        trainingDays: data.profile?.trainingDays?.length ? data.profile.trainingDays : ["Monday", "Wednesday", "Friday"],
        trainingAvailability: data.profile?.trainingAvailability || "",
        limitations: data.profile?.limitations || "",
        dietaryPreferences: data.profile?.dietaryPreferences || [],
        foodAllergies: data.profile?.foodAllergies || [],
        accessibilityPrefs: data.profile?.accessibilityPrefs || [],
      });
    });
  }, []);

  return (
    <div>
      <PageHeader title="Set up your profile" subtitle="These answers shape planning, nutrition, and safety rules. You can change them later." />
      <Card>
        {initial ? (
          <ProfileForm initial={initial} submitLabel="Save and open dashboard" onSaved={() => router.replace("/dashboard")} />
        ) : (
          <p className="muted">Loading profile…</p>
        )}
      </Card>
    </div>
  );
}
