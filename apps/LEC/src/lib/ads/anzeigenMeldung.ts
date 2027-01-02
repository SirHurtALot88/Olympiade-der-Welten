import type { PrismaClient } from "@prisma/client";

/**
 * Anzeigen-Zeile für die tägliche Meldung (Chris 02.01.2027: „da kannst du ja auch reinschreiben, wenn sich Traffic geändert hat“):
 * wie viele Anzeigensätze seit dem letzten Bericht hoch/runter gingen (mit Spanne) und wie sich die Einblendungen der letzten vollen Woche zur Woche davor
 * verändert haben. Ohne Änderung und ohne auffälligen Traffic (weniger als `AUFFAELLIG_AB` Veränderung) gibt es keine Zeile.
 */
export const AUFFAELLIG_AB = 0.25;

export interface AnzeigenLage {
  hoch: number;
  runter: number;
  /** Niedrigster und höchster neuer Satz der Änderungen (Prozent); null ohne Änderung. */
  von: number | null;
  bis: number | null;
  /** Einblendungen (Anzeigen-Impressionen) der letzten vollen Woche und der Woche davor; null = nicht gespeichert. */
  impressionen: number | null;
  impressionenVorwoche: number | null;
}

const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });

export function einblendungenAenderung(l: AnzeigenLage): number | null {
  if (l.impressionen === null || l.impressionenVorwoche === null || l.impressionenVorwoche <= 0) return null;
  return l.impressionen / l.impressionenVorwoche - 1;
}

/** Kurzer Text oder null (dann keine Zeile). */
export function anzeigenText(l: AnzeigenLage): string | null {
  const d = einblendungenAenderung(l);
  const auffaellig = d !== null && Math.abs(d) >= AUFFAELLIG_AB;
  const teile: string[] = [];
  if (l.hoch + l.runter > 0) {
    const sp = l.von !== null && l.bis !== null ? (l.von === l.bis ? ` (auf ${nf(l.von, l.von % 1 ? 1 : 0)} %)` : ` (neue Sätze ${nf(l.von, l.von % 1 ? 1 : 0)} bis ${nf(l.bis, l.bis % 1 ? 1 : 0)} %)`) : "";
    teile.push(`Anzeigen: ${l.hoch} hoch, ${l.runter} runter${sp}`);
  }
  if (d !== null && (teile.length > 0 || auffaellig)) {
    teile.push(`Einblendungen ${d >= 0 ? "+" : "−"}${nf(Math.abs(d) * 100)} % zur Vorwoche${auffaellig && d < 0 ? ", ich steuere gegen" : ""}`);
  }
  if (teile.length === 0) return null;
  return teile.join(", ");
}

/** Lädt die Lage: Satzänderungen seit `seit` (alle Quellen außer Tests) und die beiden letzten vollen Wochen. */
export async function ladeAnzeigenLage(prisma: PrismaClient, seit: Date, now: Date = new Date()): Promise<AnzeigenLage> {
  const rows = await prisma.adRate.findMany({ where: { since: { gte: seit, lte: now }, source: { not: "test" } }, select: { rate: true, prevRate: true } });
  let hoch = 0;
  let runter = 0;
  let von: number | null = null;
  let bis: number | null = null;
  for (const r of rows) {
    if (r.prevRate === null || Math.abs(r.rate - r.prevRate) < 1e-9) continue;
    if (r.rate > r.prevRate) hoch++;
    else runter++;
    von = von === null ? r.rate : Math.min(von, r.rate);
    bis = bis === null ? r.rate : Math.max(bis, r.rate);
  }
  const wochen = await prisma.adWeek.findMany({ where: { weekEnd: { lt: now } }, orderBy: { weekStart: "desc" }, take: 2, select: { adImpressions: true } });
  return { hoch, runter, von, bis, impressionen: wochen[0]?.adImpressions ?? null, impressionenVorwoche: wochen[1]?.adImpressions ?? null };
}
