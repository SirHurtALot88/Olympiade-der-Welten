import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadWidget } from "@/lib/widget/load";
import { pruefeWidgetSchluessel, schluesselAusAnfrage } from "@/lib/widget/schluessel";
import { widgetAlsText } from "@/lib/widget/widget";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store" } as const;

/**
 * Nur lesende Adresse für das Handy-Widget (KWGT, HTTP Shortcuts). Öffentlich in der Middleware (genau dieser Pfad, ohne Unterpfade),
 * die Route prüft den Widget-Schlüssel selbst: `?k=<schlüssel>` oder `Authorization: Bearer <schlüssel>`. `?f=text` liefert eine kurze Textfassung.
 */
export async function GET(req: Request) {
  const ok = await pruefeWidgetSchluessel(prisma, schluesselAusAnfrage(req)).catch(() => false);
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: HEADERS });
  const w = await loadWidget(prisma);
  if (new URL(req.url).searchParams.get("f") === "text") {
    return new NextResponse(widgetAlsText(w), { headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  }
  return NextResponse.json(w, { headers: HEADERS });
}
