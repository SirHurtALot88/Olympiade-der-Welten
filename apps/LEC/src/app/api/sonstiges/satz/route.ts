import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { SATZ_MAX, SATZ_MIN, klemmeSatz, setzeSaetze } from "@/lib/ebay/anzeigenSetzen";
import { ladeSonstiges } from "@/lib/sonstiges/load";
import { ladeZustand, speichereZustand } from "@/lib/sonstiges/zustand";
import { protokolliere } from "@/lib/ebay/anzeigenSetzen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * { itemId, satz }: setzt den Anzeigensatz EINES Angebots außerhalb von Sammelkarten (Seite „Sonstige Artikel“) bei eBay und merkt ihn in LEC.
 * Nur für Angebote, die diese Seite selbst zeigt. Die Anzeigen-Automatik für Karten fasst diese Angebote nicht an.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { itemId?: unknown; satz?: unknown } | null;
  const itemId = typeof b?.itemId === "string" ? b.itemId.trim() : "";
  const satz = typeof b?.satz === "number" ? b.satz : Number.NaN;
  if (!itemId || !Number.isFinite(satz)) return NextResponse.json({ error: "Angebotsnummer oder Satz fehlt." }, { status: 400 });
  if (satz < SATZ_MIN || satz > SATZ_MAX) return NextResponse.json({ error: `Satz nur von ${SATZ_MIN} bis ${SATZ_MAX} %.` }, { status: 400 });
  const zeilen = await ladeSonstiges(prisma);
  const z = zeilen.find((x) => x.itemId === itemId);
  if (!z) return NextResponse.json({ error: "Dieses Angebot gehört nicht zu den sonstigen Artikeln." }, { status: 404 });
  const neu = klemmeSatz(satz);
  try {
    const erg = await setzeSaetze(prisma, [{ listingId: itemId, satz: neu, name: z.name }], { wer: "Seite Sonstige Artikel" });
    const e = erg.eintraege[0];
    if (!e || e.status === "fehler" || e.status === "blockiert") return NextResponse.json({ error: e?.hinweis ?? "eBay hat den Satz nicht übernommen." }, { status: 502 });
    const zustand = await ladeZustand(prisma);
    zustand.saetze[itemId] = { satz: neu, since: new Date().toISOString(), vorher: z.satz, grund: "von Hand gesetzt" };
    await speichereZustand(prisma, zustand);
    await protokolliere(prisma, { at: new Date().toISOString(), wer: "Seite Sonstige Artikel", text: `Satz für ${itemId} (${z.name}) auf ${neu} % gesetzt (vorher ${z.satz ?? "unbekannt"}).` });
    return NextResponse.json({ ok: true, satz: neu, status: e.status });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Fehlgeschlagen." }, { status: 502 });
  }
}
