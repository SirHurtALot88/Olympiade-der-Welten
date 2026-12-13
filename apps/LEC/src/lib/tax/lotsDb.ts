import { berlinTag } from "../zeit";
import type { PrismaClient } from "@prisma/client";
import { planStichtag, STICHTAG_GRUND, stichtagTopf, type StichtagPlan } from "./lots";
import { REGELBESTEUERUNG_AB } from "./regime";
import { loadSetDates, setPrefix } from "./setDates";

/**
 * Datenbank-Seite der Töpfe (Konzept docs/enterich-cards/DIFFERENZBESTEUERUNG_KONZEPT_08_12.md): Stichtag-Einteilung des Bestands.
 * Die Regeln selbst stehen in ./lots.ts.
 */

const STICHTAG_KEY = "steuer.stichtag";
/** Eingefrorene Stichtagsliste je Artikel (Topf, Grund, Stück, EK), beim Festschreiben gespeichert; Datei über /api/tax/export?art=stichtag. */
export const STICHTAG_LISTE_KEY = "steuer.stichtag.liste";


/** Topf, den ein Artikel nach der Stichtag-Regel bekäme (für die Anzeige im Artikel): verkauft je, vorgemerkt, angelegt. */
export async function stichtagPrognose(prisma: PrismaClient, articleId: string): Promise<{ topf: "19" | "25a"; grund: string; privat: boolean } | null> {
  const [art, sold, privat] = await Promise.all([
    prisma.article.findUnique({ where: { id: articleId }, select: { createdAt: true } }),
    prisma.sale.aggregate({ where: { articleId }, _sum: { qty: true } }),
    loadPrivatGekauft(prisma),
  ]);
  if (!art) return null;
  const p = privat.has(articleId);
  const r = stichtagTopf(sold._sum.qty ?? 0, p, berlinTag(art.createdAt));
  return { topf: r.topf, grund: STICHTAG_GRUND[r.grund], privat: p };
}
const PRIVAT_KEY = "steuer.privatGekauft";

/**
 * Vormerkung „von privat gekauft“ je Artikel (Chris 09.12.2026): neue Artikel, deren Bestand privat gekauft wurde, gehören in Topf § 25a,
 * auch wenn sie am Stichtag 0 Verkäufe haben bzw. nach dem Stichtag neu eingelesen werden.
 */
export async function loadPrivatGekauft(prisma: PrismaClient): Promise<Set<string>> {
  const row = await prisma.appSetting.findUnique({ where: { key: PRIVAT_KEY } });
  if (!row) return new Set();
  try {
    const v = JSON.parse(row.value) as unknown;
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export async function setzePrivatGekauft(prisma: PrismaClient, articleId: string, privat: boolean): Promise<Set<string>> {
  const s = await loadPrivatGekauft(prisma);
  if (privat) s.add(articleId);
  else s.delete(articleId);
  const value = JSON.stringify([...s]);
  await prisma.appSetting.upsert({ where: { key: PRIVAT_KEY }, create: { key: PRIVAT_KEY, value }, update: { value } });
  return s;
}
/** Zeitpunkt der Lose aus dem Stichtag: 31.12.2026, 24 Uhr Berliner Zeit. */
export const STICHTAG_AM = new Date("2026-12-31T23:00:00.000Z");

export interface StichtagStand {
  at: string;
  summe: StichtagPlan["summe"];
}

/** Verkaufte Stück je Artikel über die ganze bekannte Historie. */
async function soldEverByArticle(prisma: PrismaClient): Promise<Map<string, number>> {
  const rows = await prisma.sale.groupBy({ by: ["articleId"], _sum: { qty: true } });
  return new Map(rows.map((r) => [r.articleId, r._sum.qty ?? 0]));
}

/** Einteilung des heutigen Bestands nach der Stichtag-Regel (0 Verkäufe = 19 %, sonst § 25a); nur lesen. */
export async function loadStichtagPlan(prisma: PrismaClient): Promise<StichtagPlan> {
  const [articles, sold, dates, privat] = await Promise.all([
    prisma.article.findMany({ where: { stock: { gt: 0 } }, select: { id: true, nameRaw: true, stock: true, currentEk: true, setCode: true, createdAt: true }, orderBy: { nameRaw: "asc" } }),
    soldEverByArticle(prisma),
    loadSetDates(prisma),
    loadPrivatGekauft(prisma),
  ]);
  // Ohne geladene Set-Daten (YGOPRODeck nicht erreichbar) wäre jeder Artikel „Set unbekannt“: dann gilt die Regel ohne Editionen nicht als geprüft.
  const haveDates = Object.keys(dates).length > 0;
  return planStichtag(
    articles.map((a) => {
      const prefix = setPrefix(a.setCode);
      return { id: a.id, name: a.nameRaw, stock: a.stock, soldEver: sold.get(a.id) ?? 0, ek: a.currentEk, setDatum: haveDates ? (prefix ? dates[prefix] ?? null : null) : null, privat: privat.has(a.id), angelegt: berlinTag(a.createdAt) };
    })
  );
}

export async function loadStichtagStand(prisma: PrismaClient): Promise<StichtagStand | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: STICHTAG_KEY } });
  if (!row) return null;
  try {
    return JSON.parse(row.value) as StichtagStand;
  } catch {
    return null;
  }
}

/**
 * Stichtag festschreiben: je Artikel mit Bestand ein Los (Topf nach der Stichtag-Regel, EK = aktueller EK). Läuft genau einmal
 * (ein zweiter Aufruf gibt den gespeicherten Stand zurück) und frühestens am 01.01.2027 (Berliner Tag), außer `force` (Tests).
 */
export async function applyStichtag(prisma: PrismaClient, now: Date = new Date(), opts: { force?: boolean } = {}): Promise<StichtagStand | null> {
  const done = await loadStichtagStand(prisma);
  if (done) return done;
  const berlinDay = berlinTag(now);
  if (!opts.force && berlinDay < REGELBESTEUERUNG_AB) return null;
  const plan = await loadStichtagPlan(prisma);
  const data = plan.rows.map((r) => ({ articleId: r.id, topf: r.topf, menge: r.stock, rest: r.stock, ekBrutto: r.ek, herkunft: "stichtag", am: STICHTAG_AM }));
  const stand: StichtagStand = { at: now.toISOString(), summe: plan.summe };
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < data.length; i += 500) await tx.stockLot.createMany({ data: data.slice(i, i + 500) });
    await tx.appSetting.create({ data: { key: STICHTAG_KEY, value: JSON.stringify(stand) } });
    const liste = plan.rows.map((r) => ({ id: r.id, name: r.name, topf: r.topf, grund: r.grund, stueck: r.stock, ek: r.ek }));
    await tx.appSetting.upsert({ where: { key: STICHTAG_LISTE_KEY }, create: { key: STICHTAG_LISTE_KEY, value: JSON.stringify(liste) }, update: { value: JSON.stringify(liste) } });
  });
  return stand;
}
