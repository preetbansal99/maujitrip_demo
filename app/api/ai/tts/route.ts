import { NextResponse } from "next/server";

function cleanSpeechText(raw: string): string {
  return (raw || "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*#_`~>]/g, "")
    .replace(/₹\s*(\d[\d,]*)/g, "$1 rupees")
    .replace(/\u2014/g, ", ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 900);
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      text?: string;
      voice?: string;
      lang?: string;
    };
    const rawText = typeof body.text === "string" ? body.text : "";
    const speechText = cleanSpeechText(rawText);

    if (!speechText) {
      return NextResponse.json(
        { ok: false, error: "Missing text for TTS" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      speechText,
      lang: body.lang || "en-IN",
      voiceHint: body.voice || "Rishi",
      rate: 1.0,
      pitch: 1.0,
      engine: "web-speech-en-IN",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "TTS preparation failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const text = cleanSpeechText(searchParams.get("text") || "Welcome to MaujiTrip travel planner.");
  return NextResponse.json({
    ok: true,
    speechText: text,
    lang: "en-IN",
    engine: "web-speech-en-IN",
  });
}
