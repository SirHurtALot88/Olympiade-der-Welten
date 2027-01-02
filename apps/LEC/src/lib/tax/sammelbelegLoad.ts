import type { PrismaClient } from "@prisma/client";
import { getAccessToken } from "../ebay/oauth";
import { holeAuszahlungenListe, holeTransaktionen, mitSignaturVarianten } from "../ebay/finances";
import { ladeOderErzeugeSchluessel } from "../ebay/signatur";
import { zeilenFuerBestellung } from "./aufzeichnung25a";
import type { Zuteilung } from "./lots";
import { steuerTag } from "./load";
import { auszahlungenAusBuchungen, baueSammelbeleg, berlinerTag, fasseMonatZusammen, ordneAuszahlungenZu, type Monatsbeleg, type Sammelbeleg, type SbAuszahlung, type SbBestellung, type Zuordnung } from "./sammelbeleg";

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

interface Fenster {
  auszahlungen: SbAuszahlung[];
  zuordnung: Zuordnung;
}

const TAG_MS = 86_400_000;
const plusTage = (iso: string, n: number) => new Date(new Date(iso).getTime() + n * TAG_MS).toISOString().slice(0, 10);

/** Auszahlungen und alle Buchungen des Fensters (`bis` ausschließlich), Buchungen den Auszahlungen zugeordnet (siehe `ordneAuszahlungenZu`). */
async function ladeFenster(prisma: PrismaClient, von: string, bis: string): Promise<Fenster> {
  const token = await getAccessToken(prisma);
  const signer = await ladeOderErzeugeSchluessel(prisma);
  const liste = await ladeAuszahlungen(prisma, von, bis);
  const buchungen = (await mitSignaturVarianten((v) => holeTransaktionen(token, von, bis, fetch, signer, v))).wert;
  return { auszahlungen: liste.auszahlungen, zuordnung: ordneAuszahlungenZu(liste.auszahlungen, buchungen) };
}

/** Sammelbeleg einer Auszahlung. `fenster` (intern) spart beim Monatsbeleg das mehrfache Laden. */
export async function ladeSammelbeleg(prisma: PrismaClient, payoutId: string, bekannt: SbAuszahlung | null = null, fenster?: Fenster): Promise<Sammelbeleg> {
  if (!fenster) {
    const morgen = plusTage(new Date().toISOString(), 2);
    if (!bekannt) bekannt = (await ladeAuszahlungen(prisma, "2026-10-01", morgen)).auszahlungen.find((a) => a.payoutId === payoutId) ?? null;
    if (!bekannt?.datum) throw new Error(`Auszahlung ${payoutId} nicht gefunden`);
    fenster = await ladeFenster(prisma, plusTage(bekannt.datum, -100), plusTage(bekannt.datum, 2));
  }
  const auszahlung = bekannt ?? fenster.auszahlungen.find((a) => a.payoutId === payoutId);
  if (!auszahlung) throw new Error(`Auszahlung ${payoutId} nicht gefunden`);
  const buchungen = fenster.zuordnung.je.get(payoutId) ?? [];
  const refs = [...new Set(buchungen.map((t) => t.orderId).filter((r): r is string => !!r))];
  const b = baueSammelbeleg(auszahlung, buchungen, await ladeBestellungen(prisma, refs));
  if (fenster.zuordnung.exakt.get(payoutId) === false) b.warnungen.unshift("Die Buchungen dieser Auszahlung konnten nur nach Zeit abgegrenzt werden, nicht auf den Cent: Rest in der Übersicht beachten.");
  return b;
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

export const istMonat = (s: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const monatsGrenzen = (monat: string): { von: string; bis: string } => {
  const [j, m] = monat.split("-").map(Number);
  return { von: `${monat}-01`, bis: m === 12 ? `${j + 1}-01-01` : `${j}-${String(m + 1).padStart(2, "0")}-01` };
};

/** Monatsbeleg: alle Auszahlungen, die im Monat (Berliner Tag des Auszahlungsdatums) ausgezahlt wurden, plus Verkäufe, die noch warten. */
export async function ladeMonatsbeleg(prisma: PrismaClient, monat: string, heute: string = new Date().toISOString().slice(0, 10)): Promise<Monatsbeleg> {
  const { von, bis } = monatsGrenzen(monat);
  // Fenster um je einen Tag erweitern (UTC gegen Berliner Tag), danach exakt nach Berliner Tag filtern.
  const tag = (d: string, plus: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + plus * 86_400_000).toISOString().slice(0, 10);
  const fenster = await ladeFenster(prisma, plusTage(von, -100), tag(bis, 1));
  const imMonat = fenster.auszahlungen.filter((a) => {
    const t = berlinerTag(a.datum);
    return t != null && t >= von && t < bis;
  });
  const belege: Sammelbeleg[] = [];
  for (const a of imMonat) belege.push(await ladeSammelbeleg(prisma, a.payoutId, a, fenster));
  // Noch nicht ausgezahlt: Verkäufe nach der letzten Auszahlung.
  const offen = fenster.zuordnung.offen.filter((t) => t.typ === "SALE");
  const wartet = { anzahl: new Set(offen.map((t) => t.orderId ?? t.datum)).size, brutto: Math.round(offen.reduce((s, t) => s + t.betrag + t.gebuehr, 0) * 100) / 100 };
  return fasseMonatZusammen(monat, belege, wartet, heute);
}
