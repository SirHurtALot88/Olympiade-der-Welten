import type { PrismaClient } from "@prisma/client";
import { HAND_RATE_MAX, RATE_MAX, RATE_MIN, RATE_START } from "./step";
import { dayKey } from "../orders/days";
import { abverkaufMindestsatz } from "./abverkaufMindestsatz";

/**
 * Ladenhüter-Werbung (Chris, 15.12.2026): Für die Artikel der Sonderregel entfällt jede Senkung durch eine Regel, also unter den
 * Mindestsatz und unter den aktuellen Satz (ein Handsatz von 20 % bleibt stehen). `aktuell` liefert den heutigen Satz.
 */
export function mitAbverkaufMindestsatz(changes: RateChange[], tag: string, aktuell: (articleId: string) => number): RateChange[] {
  return changes.filter((c) => {
    const min = abverkaufMindestsatz(c.articleId, tag);
    return min === null || !(c.newRate < Math.max(min, aktuell(c.articleId)));
  });
}

export type RateSource = "start" | "regel" | "hand" | "test";

export interface RateEntry {
  articleId: string;
  rate: number;
  since: Date;
  reason: string | null;
  prevRate: number | null;
  source: RateSource;
  batch: string | null;
}

/** Satz auf eine Nachkommastelle im erlaubten Rahmen 2 bis 15 % (von Hand: `max` = HAND_RATE_MAX, bis 20 %). */
export function clampRate(rate: number, max: number = RATE_MAX): number {
  return Math.min(max, Math.max(RATE_MIN, Math.round(rate * 10) / 10));
}

/** Der Verlauf je Artikel (ältester Eintrag zuerst). */
export async function loadRateHistory(prisma: PrismaClient): Promise<Map<string, RateEntry[]>> {
  const rows = await prisma.adRate.findMany({ orderBy: [{ since: "asc" }, { id: "asc" }] });
  const out = new Map<string, RateEntry[]>();
  for (const r of rows) {
    const e: RateEntry = { articleId: r.articleId, rate: r.rate, since: r.since, reason: r.reason, prevRate: r.prevRate, source: r.source as RateSource, batch: r.batch };
    (out.get(r.articleId) ?? out.set(r.articleId, []).get(r.articleId)!).push(e);
  }
  return out;
}

/** Aktueller Satz: neuester Eintrag, sonst der Startsatz. */
export function currentRate(history: RateEntry[] | undefined): { rate: number; entry: RateEntry | null } {
  const last = history && history.length > 0 ? history[history.length - 1] : null;
  return { rate: last ? last.rate : RATE_START, entry: last };
}

export interface RateChange {
  articleId: string;
  newRate: number;
  reason: string;
}

/** Schreibt Änderungen als neue Einträge; `prevRate` ist der bisherige Satz. Gibt die Chargen-Nummer zurück (leer ohne Änderung). */
async function writeChanges(prisma: PrismaClient, changes: RateChange[], source: RateSource, batch: string | null, now: Date): Promise<number> {
  if (changes.length === 0) return 0;
  const history = await loadRateHistory(prisma);
  const data = changes.map((c) => {
    const prev = currentRate(history.get(c.articleId)).rate;
    return { articleId: c.articleId, rate: clampRate(c.newRate, source === "hand" || source === "test" || source === "regel" ? HAND_RATE_MAX : RATE_MAX), since: now, reason: c.reason, prevRate: prev, source, batch };
  });
  await prisma.adRate.createMany({ data });
  return data.length;
}

/** „Vorschläge übernehmen“: alle Schritte der Regel als eine Charge (source „regel“), zurücknehmbar. `batchName`: eigene Chargen-Nummer, z. B. `runde-2026-12-14` (Regelwerk). */
export async function applyProposals(prisma: PrismaClient, changes: RateChange[], now: Date = new Date(), batchName?: string): Promise<{ batch: string | null; count: number }> {
  const history = await loadRateHistory(prisma);
  const aktuell = (id: string) => currentRate(history.get(id)).rate;
  const real = mitAbverkaufMindestsatz(changes, dayKey(now.toISOString()), aktuell).filter((c) => Number.isFinite(c.newRate));
  if (real.length === 0) return { batch: null, count: 0 };
  const batch = batchName ?? `regel-${now.getTime()}`;
  const count = await writeChanges(prisma, real, "regel", batch, now);
  return { batch, count };
}

/** Satz von Hand (2 bis 20 %, Chris 15.12.2026). */
export async function setHandRate(prisma: PrismaClient, articleId: string, rate: number, now: Date = new Date()): Promise<number> {
  if (!Number.isFinite(rate)) throw new Error("Satz fehlt.");
  const r = clampRate(rate, HAND_RATE_MAX);
  await writeChanges(prisma, [{ articleId, newRate: r, reason: "von Hand gesetzt" }], "hand", null, now);
  return r;
}

/** Nimmt die letzte Übernahme zurück (löscht die Einträge der neuesten Charge; der vorherige Eintrag gilt wieder). Null ohne Übernahme. */
export async function undoLastProposalBatch(prisma: PrismaClient): Promise<{ batch: string; count: number } | null> {
  const last = await prisma.adRate.findFirst({ where: { source: "regel", batch: { not: null } }, orderBy: [{ since: "desc" }, { id: "desc" }] });
  if (!last?.batch) return null;
  const res = await prisma.adRate.deleteMany({ where: { batch: last.batch } });
  return { batch: last.batch, count: res.count };
}

/** Test: Satz setzen (source „test“), für den Start und das Ende der Ehrlichkeitsprobe. */
export async function setTestRates(prisma: PrismaClient, changes: RateChange[], now: Date = new Date()): Promise<number> {
  return writeChanges(prisma, changes, "test", null, now);
}

/** CSV für die Sammelbearbeitung im Seller Hub: `Artikelnummer;Anzeigensatz` (Komma als Dezimalzeichen, eine Nachkommastelle). */
export function ratesCsv(rows: { itemId: string; rate: number }[]): string {
  const lines = rows.map((r) => `${r.itemId};${(Math.round(r.rate * 10) / 10).toFixed(1).replace(".", ",")}`);
  return ["Artikelnummer;Anzeigensatz", ...lines].join("\r\n") + "\r\n";
}
