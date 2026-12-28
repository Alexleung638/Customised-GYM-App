import { NextResponse } from "next/server";
import { requireUser, unauthorized } from "@/lib/auth";
import { serializeProfile } from "@/lib/profile";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return NextResponse.json({
    user: { id: user.id, email: user.email },
    profile: serializeProfile(user.profile),
  });
}
