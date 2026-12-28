import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { getAccessToken } from "@/lib/ebay/oauth";
import { holeVorlage } from "@/lib/ebay/einstellenEbay";
import { vorlageItemId, VORLAGE_KEY } from "@/lib/einstellen/entwuerfe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Das Vorlage-Angebot, aus dem neue Angebote Kategorie, Richtlinien, Ort, Beschreibung und Zustand übernehmen (nur lesen, `GetItem`). */
export async function GET() {
  const id = await vorlageItemId(prisma);
  if (!id) return NextResponse.json({ error: "keine_vorlage", message: "Kein aktives Angebot als Vorlage gefunden." }, { status: 404 });
  try {
    const v = await holeVorlage(await getAccessToken(prisma), id);
    return NextResponse.json({ ok: true, vorlage: { ...v, beschreibungLaenge: v.beschreibung.length, beschreibung: v.beschreibung.slice(0, 4000) } });
  } catch (e) {
    return NextResponse.json({ error: "ebay", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}

/** Andere Vorlage wählen: `{ itemId }` (mit Anmeldung). */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { itemId?: unknown } | null;
  const itemId = typeof b?.itemId === "string" ? b.itemId.trim() : "";
  if (!/^\d{9,15}$/.test(itemId)) return NextResponse.json({ error: "bad_request", message: "eBay-Nummer ungültig." }, { status: 400 });
  try {
    await holeVorlage(await getAccessToken(prisma), itemId);
  } catch (e) {
    return NextResponse.json({ error: "ebay", message: e instanceof Error ? e.message : String(e) }, { status: 422 });
  }
  await prisma.appSetting.upsert({ where: { key: VORLAGE_KEY }, create: { key: VORLAGE_KEY, value: itemId }, update: { value: itemId } });
  return NextResponse.json({ ok: true, itemId });
}
