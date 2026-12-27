import { NextResponse, type NextRequest } from "next/server";
import { berechneKarten, KatalogFehler, MAX_KARTEN, type KarteIn } from "@/lib/einstellen/berechne";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Neue Karten einstellen (Chris 14.12.2026). POST { karten: [{ code, seltenheit, name?, auflage?, zustand?, pack?, ek?, cm? }] }
 * → je Karte Titel, Artikelmerkmale für eBay, Steuertopf, Cardmarket-Werte und -Link, Marktwert, Spanne, Einstiegspreis, Marge und ob es den Artikel schon gibt.
 * Nur lesen, nichts wird angelegt. Rechnung wie im Sortiment (`lib/einstellen/berechne.ts`). Anleitung: docs/enterich-cards/KARTEN_EINSTELLEN.md.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { karten?: KarteIn[] } | null;
  const karten = Array.isArray(body?.karten) ? body.karten : [];
  if (karten.length === 0) return NextResponse.json({ error: "karten fehlt: [{ code, seltenheit, … }]" }, { status: 400 });
  if (karten.length > MAX_KARTEN) return NextResponse.json({ error: `höchstens ${MAX_KARTEN} Karten je Abfrage` }, { status: 400 });
  try {
    const r = await berechneKarten(karten);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    if (e instanceof KatalogFehler) return NextResponse.json({ error: e.message }, { status: 502 });
    throw e;
  }
}
