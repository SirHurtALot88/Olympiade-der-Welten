import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { istDatum, istMonat, ladeAuszahlungen, ladeMonatsbeleg, ladeSammelbeleg } from "@/lib/tax/sammelbelegLoad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Nur lesend. `GET /api/tax/sammelbeleg?von=2027-01-01&bis=2027-02-01` listet die eBay-Auszahlungen (bis ausschließlich),
 * `GET /api/tax/sammelbeleg?monat=2027-01` liefert den Monatsbeleg (alle Auszahlungen des Monats, Hauptweg, Chris 02.01.2027),
 * `GET /api/tax/sammelbeleg?payout=<id>` liefert den Sammelbeleg einer Auszahlung als JSON (Seite: /steuer/sammelbeleg).
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  try {
    if (p.get("probe") === "2") return NextResponse.json(await probeListe(p.get("von") ?? "", p.get("bis") ?? "", Number(p.get("offset") ?? "0") || 0));
    if (p.get("probe") === "1") return NextResponse.json(await probeTransaktionen(p.get("von") ?? "", p.get("bis") ?? "", (p.get("orders") ?? "").split(",").filter(Boolean)));
    const monat = p.get("monat");
    if (monat) return istMonat(monat) ? NextResponse.json(await ladeMonatsbeleg(prisma, monat)) : NextResponse.json({ error: "monat im Format JJJJ-MM" }, { status: 400 });
    const payout = p.get("payout");
    if (payout) return NextResponse.json(await ladeSammelbeleg(prisma, payout));
    const von = p.get("von") ?? "";
    const bis = p.get("bis") ?? "";
    if (!istDatum(von) || !istDatum(bis) || bis <= von) return NextResponse.json({ error: "payout=<id> oder von und bis (JJJJ-MM-TT, bis nach von)" }, { status: 400 });
    return NextResponse.json(await ladeAuszahlungen(prisma, von, bis));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}

/** Hilfsroute zur Diagnose (nur Feldnamen, Zählungen und Beträge, keine Namen): welche Felder eBay je Buchung liefert. */
async function probeTransaktionen(von: string, bis: string, orders: string[]) {
  const { getAccessToken } = await import("@/lib/ebay/oauth");
  const { ladeOderErzeugeSchluessel } = await import("@/lib/ebay/signatur");
  const { hole, FINANCES_BASE, mitSignaturVarianten } = await import("@/lib/ebay/finances");
  const token = await getAccessToken(prisma);
  const signer = await ladeOderErzeugeSchluessel(prisma);
  const filter = `transactionDate:[${von}T00:00:00.000Z..${bis}T00:00:00.000Z]`;
  const url = `${FINANCES_BASE}/transaction?filter=${encodeURIComponent(filter)}&limit=200`;
  const { wert } = await mitSignaturVarianten((v) => hole<{ transactions?: Record<string, unknown>[]; total?: number }>(url, token, fetch, signer, v));
  const liste = wert.transactions ?? [];
  const schluessel = new Set<string>();
  for (const t of liste) for (const k of Object.keys(t)) schluessel.add(k);
  const zaehl = (f: (t: Record<string, unknown>) => string) => liste.reduce<Record<string, number>>((m, t) => ((m[f(t)] = (m[f(t)] ?? 0) + 1), m), {});
  return {
    gesamt: wert.total ?? null,
    geladen: liste.length,
    schluessel: [...schluessel].sort(),
    status: zaehl((t) => String(t.transactionStatus)),
    payoutIdVorhanden: zaehl((t) => (t.payoutId ? "ja" : "nein")),
    ausgewaehlt: liste
      .filter((t) => typeof t.orderId === "string" && orders.includes(t.orderId as string))
      .map((t) => ({ orderId: t.orderId, typ: t.transactionType, status: t.transactionStatus, payoutId: t.payoutId ?? null, datum: t.transactionDate, betrag: t.amount, gebuehr: t.totalFeeAmount, buchung: t.bookingEntry })),
  };
}

/** Diagnose 2: kompakte Buchungsliste (Zeit, Typ, Status, Betrag mit Vorzeichen, Bestellnummer) je Seite, bei Abbuchungen die Verweise. */
async function probeListe(von: string, bis: string, offset: number) {
  const { getAccessToken } = await import("@/lib/ebay/oauth");
  const { ladeOderErzeugeSchluessel } = await import("@/lib/ebay/signatur");
  const { hole, FINANCES_BASE, mitSignaturVarianten } = await import("@/lib/ebay/finances");
  const token = await getAccessToken(prisma);
  const signer = await ladeOderErzeugeSchluessel(prisma);
  const filter = `transactionDate:[${von}T00:00:00.000Z..${bis}T00:00:00.000Z]`;
  const url = `${FINANCES_BASE}/transaction?filter=${encodeURIComponent(filter)}&limit=200&offset=${offset}`;
  const { wert } = await mitSignaturVarianten((v) => hole<{ transactions?: Record<string, unknown>[]; total?: number }>(url, token, fetch, signer, v));
  const amt = (a: unknown) => Number((a as { value?: string } | undefined)?.value ?? 0);
  return {
    gesamt: wert.total ?? null,
    offset,
    liste: (wert.transactions ?? []).map((t) => [t.transactionDate, t.transactionType, t.transactionStatus, (t.bookingEntry === "DEBIT" ? -1 : 1) * amt(t.amount), t.orderId ?? null, amt(t.totalFeeAmount), t.transactionType === "WITHDRAWAL" ? { id: t.transactionId, refs: t.references, memo: t.transactionMemo } : undefined]),
  };
}
