import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { ordneShopKategorienZu } from "@/lib/ebay/shopKategorien";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Shop-Kategorien bei eBay zuordnen (Chris 27.12.2026). `{ modus: "vorschau" | "aendern", itemId?, start?, limit? }`.
 * Vorschau ändert nichts. „aendern“ setzt je Angebot NUR die Shop-Kategorie und prüft danach Titel, Preis und Menge. Höchstens 80 je Aufruf,
 * `naechsterStart` in der Antwort sagt, wo es weitergeht.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { modus?: unknown; itemId?: unknown; start?: unknown; limit?: unknown } | null;
  if (!b || (b.modus !== "vorschau" && b.modus !== "aendern")) return NextResponse.json({ error: "bad_request", message: 'modus muss "vorschau" oder "aendern" sein.' }, { status: 400 });
  const itemId = typeof b.itemId === "string" && /^\d{9,15}$/.test(b.itemId) ? b.itemId : undefined;
  if (b.itemId !== undefined && !itemId) return NextResponse.json({ error: "bad_request", message: "itemId ungültig." }, { status: 400 });
  const zahl = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : undefined);
  try {
    return NextResponse.json({ ok: true, ...(await ordneShopKategorienZu(prisma, { modus: b.modus, itemId, start: zahl(b.start), limit: zahl(b.limit) })) });
  } catch (e) {
    return NextResponse.json({ error: "ebay", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
