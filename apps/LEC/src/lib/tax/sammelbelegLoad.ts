import type { PrismaClient } from "@prisma/client";
import { getAccessToken } from "../ebay/oauth";
import { holeAuszahlungenListe, holeTransaktionen, holeTransaktionenMitFilter, mitSignaturVarianten } from "../ebay/finances";
import { ladeOderErzeugeSchluessel } from "../ebay/signatur";
import { zeilenFuerBestellung } from "./aufzeichnung25a";
import type { Zuteilung } from "./lots";
import { steuerTag } from "./load";
import { auszahlungenAusBuchungen, baueSammelbeleg, berlinerTag, type Sammelbeleg, type SbAuszahlung, type SbBestellung } from "./sammelbeleg";

/** Datenbank- und eBay-Seite des Sammelbelegs (./sammelbeleg.ts). Nur lesend bei eBay. */

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
export const istDatum = (s: string): boolean => DATUM.test(s);

/** Auszahlungen im Zeitraum (`bis` ausschließlich): aus der eBay-Auszahlungsliste, sonst aus den Buchungen abgeleitet. */
export async function ladeAuszahlungen(prisma: PrismaClient, von: string, bis: string): Promise<{ auszahlungen: SbAuszahlung[]; quelle: "ebay" | "berechnet"; hinweis: string | null }> {
  const token = await getAccessToken(prisma);
  const signer = await ladeOderErzeugeSchluessel(prisma);
  try {
    const { wert } = await mitSignaturVarianten((v) => holeAuszahlungenListe(token, von, bis, fetch, signer, v));
    return { auszahlungen: wert.map((p) => ({ payoutId: p.payoutId, datum: p.datum, betrag: p.betrag, quelle: "ebay" as const })), quelle: "ebay", hinweis: null };
  } catch (e) {
    // Auszahlungsliste nicht lesbar: aus den Buchungen ableiten (Betrag dann Summe der Buchungen).
    const { wert } = await mitSignaturVarianten((v) => holeTransaktionen(token, von, bis, fetch, signer, v));
    return { auszahlungen: auszahlungenAusBuchungen(wert.map((t) => ({ payoutId: t.payoutId, datum: t.datum, betrag: t.betrag }))), quelle: "berechnet", hinweis: `Auszahlungsliste nicht lesbar (${e instanceof Error ? e.message.slice(0, 120) : String(e)}), Beträge aus den Buchungen.` };
  }
}

/** Sammelbeleg einer Auszahlung; `auszahlung` (Datum, Betrag) kommt aus der Liste, fehlt sie, wird aus den Buchungen abgeleitet. */
export async function ladeSammelbeleg(prisma: PrismaClient, payoutId: string, bekannt?: SbAuszahlung | null): Promise<Sammelbeleg> {
  const token = await getAccessToken(prisma);
  const signer = await ladeOderErzeugeSchluessel(prisma);
  const { wert: buchungen } = await mitSignaturVarianten((v) => holeTransaktionenMitFilter(token, `payoutId:{${payoutId}}`, fetch, signer, v));
  const auszahlung: SbAuszahlung = bekannt ?? auszahlungenAusBuchungen(buchungen.map((t) => ({ payoutId: t.payoutId ?? payoutId, datum: t.datum, betrag: t.betrag })))[0] ?? { payoutId, datum: null, betrag: null, quelle: "berechnet" };
  const refs = [...new Set(buchungen.map((t) => t.orderId).filter((r): r is string => !!r))];
  const bestellungen = await ladeBestellungen(prisma, refs);
  return baueSammelbeleg(auszahlung, buchungen.map((t) => ({ orderId: t.orderId, typ: t.typ, datum: t.datum, betrag: t.betrag, gebuehr: t.gebuehr })), bestellungen);
}

export async function ladeBestellungen(prisma: PrismaClient, refs: string[]): Promise<Map<string, SbBestellung>> {
  const out = new Map<string, SbBestellung>();
  if (refs.length === 0) return out;
  const orders = await prisma.shopOrder.findMany({
    where: { ref: { in: refs } },
    select: { ref: true, placedAt: true, shippedAt: true, excluded: true, shippingPaid: true, invoiceNo: true, invoiceDate: true, items: { select: { articleId: true, title: true, qty: true, unitPrice: true } } },
  });
  const taxes = new Map((await prisma.orderTax.findMany({ where: { ref: { in: orders.map((o) => o.ref) } } })).map((t) => [t.ref, t]));
  const erstattungen = new Map((await prisma.erstattung.findMany({ where: { ref: { in: orders.map((o) => o.ref) } }, select: { ref: true, brutto: true, storniert: true } })).map((e) => [e.ref, e]));
  for (const o of orders) {
    const tag = steuerTag(o.placedAt.toISOString(), o.shippedAt?.toISOString() ?? null);
    const t = taxes.get(o.ref);
    const e = erstattungen.get(o.ref);
    out.set(o.ref, {
      ref: o.ref,
      invoiceNo: o.invoiceNo,
      invoiceDate: berlinerTag(o.invoiceDate?.toISOString()),
      steuerTag: tag,
      excluded: o.excluded || t?.status === "storniert",
      erstattung: e ? { brutto: e.brutto, storniert: e.storniert } : null,
      zeilen: t && t.status !== "storniert"
        ? zeilenFuerBestellung({ ref: o.ref, tag, status: t.status, expected: t.expected, lots: JSON.parse(t.lots) as (Zuteilung & { articleId: string | null })[], items: o.items, versand: o.shippingPaid })
        : null,
    });
  }
  return out;
}
