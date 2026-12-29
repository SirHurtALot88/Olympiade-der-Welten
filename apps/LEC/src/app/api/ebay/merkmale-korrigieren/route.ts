import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { einstellKatalog } from "@/lib/einstellen/katalog";
import { korrigiereMerkmale, korrigiereTitel } from "@/lib/ebay/merkmaleKorrigieren";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Artikelmerkmale der alten Karten-Angebote bei eBay korrigieren (Chris 28.12.2026). Setzt NUR die Merkmalsliste (Kartenname, Kartennummer, Typ,
 * Attribut, Monstertyp, Stufe, Angriff, Verteidigung, Seltenheit, Sprache, Ursprungsland Belgien …), nie Preis, Menge, Beschreibung; Titel nur über die feste Liste TITEL_KORREKTUREN (modus "titel").
 * GET = nur Vorschau (lesend, auch für Agenten): ?itemId=… oder ?start=0&limit=30&referenz=… . POST { modus: "vorschau" | "aendern", itemId?, start?, limit?, referenz? }
 * mit Anmeldung ändert wirklich. Höchstens 60 je Aufruf, `naechsterStart` sagt, wo es weitergeht.
 */
async function lauf(modus: "vorschau" | "aendern", p: { itemId?: string; start?: number; limit?: number; referenz?: string; foto?: { name: string; englisch?: boolean } }) {
  try {
    const k = await einstellKatalog();
    return NextResponse.json({ ok: true, ...(await korrigiereMerkmale(prisma, k, { modus, ...p })) });
  } catch (e) {
    return NextResponse.json({ error: "ebay", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}

const fotoName = (v: unknown, englisch?: unknown) => (typeof v === "string" && v.trim().length >= 3 && v.length <= 120 ? { name: v.trim(), englisch: englisch === true || englisch === "1" } : undefined);
const id = (v: unknown) => (typeof v === "string" && /^\d{9,15}$/.test(v) ? v : undefined);
const zahl = (v: unknown) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 ? n : undefined;
};

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  return lauf("vorschau", { itemId: id(q.get("itemId")), start: zahl(q.get("start")), limit: zahl(q.get("limit")), referenz: id(q.get("referenz")), foto: fotoName(q.get("fotoName"), q.get("englisch")) });
}

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { modus?: unknown; itemId?: unknown; start?: unknown; limit?: unknown; referenz?: unknown; fotoName?: unknown; englisch?: unknown } | null;
  if (!b || (b.modus !== "vorschau" && b.modus !== "aendern" && b.modus !== "titel" && b.modus !== "titel-vorschau")) return NextResponse.json({ error: "bad_request", message: 'modus muss "vorschau", "aendern", "titel" oder "titel-vorschau" sein.' }, { status: 400 });
  if (b.modus === "titel" || b.modus === "titel-vorschau") {
    // Feste, von Chris freigegebene Titelliste (TITEL_KORREKTUREN); ändert nur den Titel, nur wenn der alte Titel noch stimmt.
    try {
      return NextResponse.json({ ok: true, ergebnisse: await korrigiereTitel(prisma, { modus: b.modus === "titel" ? "aendern" : "vorschau", itemId: id(b.itemId) }) });
    } catch (e) {
      return NextResponse.json({ error: "ebay", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
    }
  }
  if (b.itemId !== undefined && !id(b.itemId)) return NextResponse.json({ error: "bad_request", message: "itemId ungültig." }, { status: 400 });
  return lauf(b.modus, { itemId: id(b.itemId), start: zahl(b.start), limit: zahl(b.limit), referenz: id(b.referenz), foto: fotoName(b.fotoName, b.englisch) });
}
