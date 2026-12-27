import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { EbayError } from "@/lib/ebay/oauth";
import { setzeEbayPreisFuerAngebot } from "@/lib/ebay/price";
import { protokolliere } from "@/lib/ebay/anzeigenSetzen";
import { ladeSonstiges } from "@/lib/sonstiges/load";
import { ladeZustand, speichereZustand } from "@/lib/sonstiges/zustand";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * { itemId, preis }: setzt den Preis EINES Angebots außerhalb von Sammelkarten (Seite „Sonstige Artikel“) bei eBay, nur StartPrice.
 * Nur für Angebote, die diese Seite selbst zeigt; Preise enden auf ,99. Bestand und Titel bleiben unberührt.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { itemId?: unknown; preis?: unknown } | null;
  const itemId = typeof b?.itemId === "string" ? b.itemId.trim() : "";
  const preis = typeof b?.preis === "number" ? b.preis : Number.NaN;
  if (!itemId || !Number.isFinite(preis)) return NextResponse.json({ error: "Angebotsnummer oder Preis fehlt." }, { status: 400 });
  const zeilen = await ladeSonstiges(prisma);
  const z = zeilen.find((x) => x.itemId === itemId);
  if (!z) return NextResponse.json({ error: "Dieses Angebot gehört nicht zu den sonstigen Artikeln." }, { status: 404 });
  try {
    const erg = await setzeEbayPreisFuerAngebot(prisma, itemId, Math.round(preis * 100) / 100);
    const jetzt = new Date();
    const zustand = await ladeZustand(prisma);
    zustand.preise[itemId] = { preis: erg.nachher, seit: jetzt.toISOString().slice(0, 10) };
    await speichereZustand(prisma, zustand);
    await protokolliere(prisma, { at: jetzt.toISOString(), wer: "Seite Sonstige Artikel", text: `Preis für ${itemId} (${z.name}) auf ${erg.nachher.toFixed(2)} € gesetzt (vorher ${erg.vorher === null ? "unbekannt" : erg.vorher.toFixed(2)} €).` });
    return NextResponse.json({ ok: true, preis: erg.nachher, vorher: erg.vorher, hinweise: erg.hinweise });
  } catch (err) {
    const status = err instanceof EbayError ? 502 : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Fehlgeschlagen." }, { status });
  }
}
