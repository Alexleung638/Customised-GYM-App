import { NextResponse } from "next/server";
import { withUser, badRequest, unavailable } from "@/lib/api";
import { getAiStatus, chatCompletion } from "@/lib/ai";
import { assertImage } from "@/lib/uploads";

export async function POST(request: Request) {
  const { error } = await withUser();
  if (error) return error;
  if (!getAiStatus().available) {
    return unavailable("Meal photo identification", "OPENAI_API_KEY");
  }

  const form = await request.formData();
  const file = form.get("photo");
  if (!(file instanceof File)) return badRequest("Upload a meal photo.");
  try {
    assertImage(file);
  } catch (err) {
    return badRequest(err instanceof Error ? err.message : "Invalid photo");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;

  try {
    const content = await chatCompletion({
      model: getAiStatus().visionModel,
      json: true,
      messages: [
        {
          role: "system",
          content:
            "Identify foods in a meal photo. Separate components such as rice, chicken, vegetables, and sauce. Do not invent nutrition numbers. Return JSON: {\"items\":[{\"name\":string,\"estimatedGrams\":number|null,\"confidence\":number,\"notes\":string}],\"uncertainty\":string,\"multipleItems\":boolean}. If unsure, say so and lower confidence. estimatedGrams is a visual estimate only.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Identify each visible food component separately." },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    });
    const parsed = JSON.parse(content) as {
      items?: Array<{ name?: string; estimatedGrams?: number | null; confidence?: number; notes?: string }>;
      uncertainty?: string;
    };
    const items = (parsed.items || [])
      .filter((item) => item.name)
      .map((item) => ({
        name: String(item.name),
        estimatedGrams: typeof item.estimatedGrams === "number" ? item.estimatedGrams : null,
        confidence: typeof item.confidence === "number" ? item.confidence : 0.4,
        notes: item.notes || "",
        source: "ai-identification",
      }));
    return NextResponse.json({
      items,
      uncertainty: parsed.uncertainty || "Identifications and portions are estimates. Confirm each item before saving.",
      identificationSource: "vision-model",
      nutritionSource: null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Food identification failed" },
      { status: 502 },
    );
  }
}
