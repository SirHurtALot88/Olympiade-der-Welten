export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { kartenZugriff } from "@/lib/kartenschmiede/besitzer";
import { istGueltigeKartenId, ladeEintrag, ladeVorschau } from "@/lib/kartenschmiede/karten-store";

/**
 * Vorschaubild einer gespeicherten Karte. Die Kartenliste trägt nur diese Adresse (mit `?v=<Speicherzeit>`), nicht das Bild:
 * Die Liste bleibt klein, und der Browser holt jedes Bild genau einmal.
 */
export async function GET(_request: Request, kontext: { params: Promise<{ id: string }> }) {
  const zugriff = await kartenZugriff();
  if (!zugriff) return new NextResponse(null, { status: 401 });
  const { id } = await kontext.params;
  if (!istGueltigeKartenId(id)) return new NextResponse(null, { status: 400 });
  // Mitspielende sehen nur Vorschaubilder von Heldenkarten (Gegner: wie nicht vorhanden)
  if (zugriff.rolle === "spieler" && ladeEintrag(zugriff.sammlung, "karten", id)?.role !== "hero") return new NextResponse(null, { status: 404 });
  const bild = ladeVorschau(zugriff.sammlung, id);
  if (!bild) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(bild.daten), {
    headers: { "Content-Type": bild.typ, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
