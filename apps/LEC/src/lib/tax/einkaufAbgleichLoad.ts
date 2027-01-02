import type { PrismaClient } from "@prisma/client";
import { dayKey, startOfBerlinDay } from "../orders/days";
import { abgleichJahr, type AbgleichJahr, type AbgleichMonatInput } from "./einkaufAbgleich";
import { NUR_BESTAETIGT } from "../billbee/einkaufStatus";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** AppSetting: im Vorjahr bezahlte, erst in `year` eingegangene Privatkäufe (brutto, Startwert des Abgleichs). */
export const vorjahrKey = (year: number) => `steuer.einkaufVorjahrBezahlt.${year}`;

/**
 * Lädt den Abgleich Wareneinkauf eines Kalenderjahres (./einkaufAbgleich.ts): EÜR-Monatswerte, Belege mit USt (Händlerkarten, Display),
 * Lose ohne Stichtag-Lose (der Stichtag ist Bestand, kein Einkauf), Einkäufe ohne Los (alles reiner Warenwert, ohne den Versand-Durchschnitt)
 * und den Startwert aus dem Vorjahr. Monat = Berliner Kalendermonat des Zugangs.
 */
export async function loadEinkaufAbgleich(prisma: PrismaClient, year: number): Promise<AbgleichJahr> {
  const von = startOfBerlinDay(`${year}-01-01`);
  const bis = startOfBerlinDay(`${year + 1}-01-01`);
  const [euer, vouchers, lots, purchases, vorjahr] = await Promise.all([
    prisma.euerMonat.findMany({ where: { jahr: year }, select: { monat: true, wareneinkauf: true } }),
    prisma.taxVoucher.findMany({ where: { kind: { in: ["haendler", "display"] }, day: { gte: `${year}-01-01`, lte: `${year}-12-31` } }, select: { day: true, amount: true } }),
    prisma.stockLot.findMany({ where: { herkunft: { not: "stichtag" }, am: { gte: von, lt: bis } }, select: { topf: true, menge: true, ekBrutto: true, purchaseId: true, am: true } }),
    prisma.purchase.findMany({ where: { ...NUR_BESTAETIGT, date: { gte: von, lt: bis } }, select: { id: true, date: true, qty: true, unitEk: true, buyShipping: true } }),
    prisma.appSetting.findUnique({ where: { key: vorjahrKey(year) } }),
  ]);
  const versand = new Map(purchases.map((p) => [p.id, p.buyShipping ?? 0]));
  const mitLos = new Set(lots.map((l) => l.purchaseId).filter((x): x is string => !!x));

  const monate: AbgleichMonatInput[] = Array.from({ length: 12 }, (_, m) => {
    const month = `${year}-${String(m + 1).padStart(2, "0")}`;
    const e = euer.find((x) => x.monat === m);
    return { month, euer: e ? e.wareneinkauf : null, belege19: 0, lec25a: 0, lec19: 0, lecOhneTopf: 0, ohneEk: 0, versandSchaetzung: 0, einkaeufe: 0 };
  });
  const zeile = (d: Date) => monate[Number(dayKey(d.toISOString()).slice(5, 7)) - 1];

  for (const v of vouchers) monate[Number(v.day.slice(5, 7)) - 1].belege19 += v.amount;
  for (const l of lots) {
    const z = zeile(l.am);
    if (l.ekBrutto === null || !(l.ekBrutto > 0)) z.ohneEk += 1;
    const wert = l.menge * (l.ekBrutto ?? 0);
    if (l.topf === "25a") {
      z.lec25a += wert;
      z.versandSchaetzung = (z.versandSchaetzung ?? 0) + (l.purchaseId ? versand.get(l.purchaseId) ?? 0 : 0);
    } else z.lec19 += wert;
  }
  for (const p of purchases) {
    if (p.qty > 0) zeile(p.date).einkaeufe = (zeile(p.date).einkaeufe ?? 0) + 1;
    if (mitLos.has(p.id) || p.qty <= 0) continue;
    zeile(p.date).lecOhneTopf += p.qty * p.unitEk;
  }
  for (const z of monate) {
    z.belege19 = r2(z.belege19);
    z.lec25a = r2(z.lec25a);
    z.lec19 = r2(z.lec19);
    z.lecOhneTopf = r2(z.lecOhneTopf);
    z.versandSchaetzung = r2(z.versandSchaetzung ?? 0);
  }
  const vj = vorjahr ? Number(vorjahr.value) : 0;
  return abgleichJahr(monate, Number.isFinite(vj) ? vj : 0);
}
