import { berlinTag } from "../zeit";
import type { PrismaClient } from "@prisma/client";
import { loadEntwurfTopf, mitEntwurfTopf } from "./entwurfTopf";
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


/** Topf, den ein Artikel nach der Stichtag-Regel bekäme (für die Anzeige im Artikel): verkauft je, angelegt, EK, Vormerkungen. */
export async function stichtagPrognose(
  prisma: PrismaClient,
  articleId: string
): Promise<{ topf: "19" | "25a"; grund: string; privat: boolean; vonHand: boolean; regelTopf: "19" | "25a" } | null> {
  const [art, sold, privatHand, ustHand, entwurf] = await Promise.all([
    prisma.article.findUnique({ where: { id: articleId }, select: { createdAt: true, currentEk: true } }),
    prisma.sale.aggregate({ where: { articleId }, _sum: { qty: true } }),
    loadPrivatGekauft(prisma),
    loadUstGekauft(prisma),
    loadEntwurfTopf(prisma),
  ]);
  if (!art) return null;
  const { privat, ust } = mitEntwurfTopf(privatHand, ustHand, entwurf);
  const soldEver = sold._sum.qty ?? 0;
  const angelegt = berlinTag(art.createdAt);
  const p = privat.has(articleId);
  const u = ust.has(articleId);
  const r = stichtagTopf(soldEver, p, angelegt, art.currentEk, u);
  const regel = stichtagTopf(soldEver, false, angelegt, art.currentEk, false);
  // „privat gekauft“ zeigt den echten Topf (Chris 13.12.): angehakt, sobald der Artikel in § 25a liegt, ob nach Regel oder von Hand.
  return { topf: r.topf, grund: STICHTAG_GRUND[r.grund], privat: r.topf === "25a", vonHand: p || u, regelTopf: regel.topf };
}

const PRIVAT_KEY = "steuer.privatGekauft";
const UST_KEY = "steuer.ustGekauft";

async function loadIdSet(prisma: PrismaClient, key: string): Promise<Set<string>> {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  if (!row) return new Set();
  try {
    const v = JSON.parse(row.value) as unknown;
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

async function saveIdSet(prisma: PrismaClient, key: string, s: Set<string>): Promise<void> {
  const value = JSON.stringify([...s]);
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

/**
 * Vormerkung „von privat gekauft“ je Artikel (Chris 09.12.2026): neue Artikel, deren Bestand privat gekauft wurde, gehören in Topf § 25a,
 * auch wenn sie am Stichtag 0 Verkäufe haben bzw. nach dem Stichtag neu eingelesen werden.
 */
export async function loadPrivatGekauft(prisma: PrismaClient): Promise<Set<string>> {
  return loadIdSet(prisma, PRIVAT_KEY);
}

/** Von Hand „mit USt-Rechnung gekauft“ (Topf 19 %), wo die Regel § 25a ergäbe („außer ich sage was anderes“, Chris 12.12.2026). */
export async function loadUstGekauft(prisma: PrismaClient): Promise<Set<string>> {
  return loadIdSet(prisma, UST_KEY);
}

/**
 * Haken „privat gekauft“ im Artikel (13.12.2026): `privat` ist der gewünschte Topf (true = § 25a, false = 19 %). Entspricht er der Regel,
 * werden beide Vormerkungen gelöscht (der Artikel folgt wieder der Regel); sonst wird die passende Vormerkung gesetzt.
 */
export async function setzeTopfVonHand(prisma: PrismaClient, articleId: string, privat: boolean): Promise<void> {
  const [art, sold, p, u] = await Promise.all([
    prisma.article.findUnique({ where: { id: articleId }, select: { createdAt: true, currentEk: true } }),
    prisma.sale.aggregate({ where: { articleId }, _sum: { qty: true } }),
    loadPrivatGekauft(prisma),
    loadUstGekauft(prisma),
  ]);
  if (!art) return;
  const regel = stichtagTopf(sold._sum.qty ?? 0, false, berlinTag(art.createdAt), art.currentEk, false).topf;
  p.delete(articleId);
  u.delete(articleId);
  if (privat && regel !== "25a") p.add(articleId);
  if (!privat && regel !== "19") u.add(articleId);
  await Promise.all([saveIdSet(prisma, PRIVAT_KEY, p), saveIdSet(prisma, UST_KEY, u)]);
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
  const [articles, sold, dates, privatHand, ustHand, entwurf] = await Promise.all([
    prisma.article.findMany({ where: { stock: { gt: 0 } }, select: { id: true, nameRaw: true, stock: true, currentEk: true, setCode: true, createdAt: true }, orderBy: { nameRaw: "asc" } }),
    soldEverByArticle(prisma),
    loadSetDates(prisma),
    loadPrivatGekauft(prisma),
    loadUstGekauft(prisma),
    loadEntwurfTopf(prisma),
  ]);
  // Topf aus „Karten einstellen“ wie eine Vormerkung (Chris 27.12.: Sammlung 19 %), auch wenn der Artikel auf einem alten Eintrag landet.
  const { privat, ust } = mitEntwurfTopf(privatHand, ustHand, entwurf);
  // Ohne geladene Set-Daten (YGOPRODeck nicht erreichbar) wäre jeder Artikel „Set unbekannt“: dann gilt die Regel ohne Editionen nicht als geprüft.
  const haveDates = Object.keys(dates).length > 0;
  return planStichtag(
    articles.map((a) => {
      const prefix = setPrefix(a.setCode);
      return { id: a.id, name: a.nameRaw, stock: a.stock, soldEver: sold.get(a.id) ?? 0, ek: a.currentEk, setDatum: haveDates ? (prefix ? dates[prefix] ?? null : null) : null, privat: privat.has(a.id), ust: ust.has(a.id), angelegt: berlinTag(a.createdAt) };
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
