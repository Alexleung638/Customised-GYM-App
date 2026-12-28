import { NextResponse } from "next/server";
import { requireUser, unauthorized } from "./auth";

export async function withUser() {
  const user = await requireUser();
  if (!user) return { user: null, error: unauthorized() };
  return { user, error: null };
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function notFound(message = "Not found") {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function unavailable(feature: string, envVar: string) {
  return NextResponse.json(
    {
      error: `${feature} is unavailable`,
      unavailable: true,
      envVar,
      message: `${feature} needs ${envVar} on the server. The rest of the app still works.`,
    },
    { status: 503 },
  );
}
