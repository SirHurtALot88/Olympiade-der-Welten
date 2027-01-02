import { berlinTag } from "../zeit";
import type { PrismaClient } from "@prisma/client";
import { loadEntwurfTopf, mitEntwurfTopf } from "./entwurfTopf";
import { ekVorErstemZugang, planStichtag, STICHTAG_GRUND, stichtagTopf, type StichtagArtikel, type StichtagPlan, type ZugangMitEk } from "./lots";
import { REGELBESTEUERUNG_AB } from "./regime";
import { loadSetDates, setPrefix } from "./setDates";
import { NUR_BESTAETIGT } from "../billbee/einkaufStatus";

/**
 * Datenbank-Seite der Töpfe (Konzept docs/enterich-cards/DIFFERENZBESTEUERUNG_KONZEPT_08_12.md): Stichtag-Einteilung des Bestands.
 * Die Regeln selbst stehen in ./lots.ts.
 */

const STICHTAG_KEY = "steuer.stichtag";
/** Eingefrorene Stichtagsliste je Artikel (Topf, Grund, Stück, EK), beim Festschreiben gespeichert; Datei über /api/tax/export?art=stichtag. */
export const STICHTAG_LISTE_KEY = "steuer.stichtag.liste";


export interface ZugangsDaten {
  zugaenge: ZugangMitEk[];
  soldVorZugang: number;
  soldSeitZugang: number;
  ekVorZugang: number | null;
  /** Keine Spur (Verkauf, Zugang, EK-Änderung) vor dem ersten Zugang: EK davor unbekannt, gilt als keiner. */
  ohneBeleg: boolean;
}

/**
 * Erfasste Zugänge mit EK vor dem Stichtag je Artikel (gemischte Lose, Chris 29.12.2026) samt Verkäufen davor/danach und dem EK der übrigen
 * Stücke. Nur Artikel mit mindestens einem Einkauf (Menge und EK über 0); `ids` grenzt ein (null = alle mit Bestand).
 */
export async function loadZugangsDaten(prisma: PrismaClient, ids: string[] | null = null): Promise<Map<string, ZugangsDaten>> {
  const where = ids ? { articleId: { in: ids } } : { article: { stock: { gt: 0 } } };
  const purchases = await prisma.purchase.findMany({ where: { ...where, ...NUR_BESTAETIGT, qty: { gt: 0 }, unitEk: { gt: 0 }, date: { lt: STICHTAG_AM } }, orderBy: { date: "asc" }, select: { articleId: true, qty: true, unitEk: true, date: true } });
  const out = new Map<string, ZugangsDaten>();
  if (purchases.length === 0) return out;
  const artIds = [...new Set(purchases.map((p) => p.articleId))];
  const [sales, changes, moves, items] = await Promise.all([
    prisma.sale.findMany({ where: { articleId: { in: artIds } }, select: { articleId: true, soldAt: true, qty: true } }),
    prisma.ekChange.findMany({ where: { articleId: { in: artIds } }, select: { articleId: true, at: true, before: true, after: true } }),
    prisma.stockMovement.findMany({ where: { articleId: { in: artIds }, ek: { gt: 0 } }, select: { articleId: true, at: true, ek: true } }),
    prisma.shopOrderItem.findMany({ where: { articleId: { in: artIds }, order: { excluded: false } }, select: { articleId: true, ekAtSale: true, order: { select: { placedAt: true } } } }),
  ]);
  const by = <T extends { articleId: string | null }>(rows: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of rows) if (r.articleId) m.set(r.articleId, [...(m.get(r.articleId) ?? []), r]);
    return m;
  };
  const pBy = by(purchases);
  const sBy = by(sales);
  const cBy = by(changes);
  const mBy = by(moves);
  const iBy = by(items);
  for (const id of artIds) {
    const ps = pBy.get(id) ?? [];
    const erster = ps[0].date;
    let vor = 0;
    let seit = 0;
    for (const s of sBy.get(id) ?? []) {
      if (s.soldAt.getTime() < erster.getTime()) vor += s.qty;
      else seit += s.qty;
    }
    const belege = [...(mBy.get(id) ?? []).map((m) => ({ at: m.at, ek: m.ek })), ...(iBy.get(id) ?? []).map((i) => ({ at: i.order.placedAt, ek: i.ekAtSale }))];
    const ek = ekVorErstemZugang(erster, cBy.get(id) ?? [], belege);
    out.set(id, { zugaenge: ps.map((p) => ({ qty: p.qty, ek: p.unitEk, am: p.date })), soldVorZugang: Math.round(vor), soldSeitZugang: Math.round(seit), ekVorZugang: ek.ek, ohneBeleg: ek.ohneBeleg });
  }
  return out;
}

const mitZugang = (a: StichtagArtikel, z: ZugangsDaten | undefined): StichtagArtikel =>
  z ? { ...a, zugaenge: z.zugaenge, soldVorZugang: z.soldVorZugang, soldSeitZugang: z.soldSeitZugang, ekVorZugang: z.ekVorZugang } : a;

/** Topf, den ein Artikel nach der Stichtag-Regel bekäme (für die Anzeige im Artikel): verkauft je, angelegt, EK, Vormerkungen, gemischte Lose. */
export async function stichtagPrognose(
  prisma: PrismaClient,
  articleId: string
): Promise<{
  topf: "19" | "25a";
  grund: string;
  privat: boolean;
  vonHand: boolean;
  regelTopf: "19" | "25a";
  teile: { topf: "19" | "25a"; stueck: number; ek: number | null; grund: string }[];
} | null> {
  const [art, sold, privatHand, ustHand, entwurf, zug] = await Promise.all([
    prisma.article.findUnique({ where: { id: articleId }, select: { createdAt: true, currentEk: true, stock: true, nameRaw: true } }),
    prisma.sale.aggregate({ where: { articleId }, _sum: { qty: true } }),
    loadPrivatGekauft(prisma),
    loadUstGekauft(prisma),
    loadEntwurfTopf(prisma),
    loadZugangsDaten(prisma, [articleId]),
  ]);
  if (!art) return null;
  const { privat, ust } = mitEntwurfTopf(privatHand, ustHand, entwurf);
  const soldEver = sold._sum.qty ?? 0;
  const angelegt = berlinTag(art.createdAt);
  const p = privat.has(articleId);
  const u = ust.has(articleId);
  const r = stichtagTopf(soldEver, p, angelegt, art.currentEk, u);
  const regel = stichtagTopf(soldEver, false, angelegt, art.currentEk, false);
  const plan = planStichtag([mitZugang({ id: articleId, name: art.nameRaw, stock: art.stock, soldEver, ek: art.currentEk, angelegt, privat: p, ust: u }, zug.get(articleId))]);
  const teile = plan.rows.map((t) => ({ topf: t.topf, stueck: t.stock, ek: t.ek, grund: STICHTAG_GRUND[t.grund] }));
  const eur = (n: number | null) => (n == null ? "ohne EK" : `EK ${n.toFixed(2).replace(".", ",")} €`);
  const grund = plan.gemischt > 0 ? `gemischt: ${plan.rows.map((t) => `${t.stock} × ${t.topf === "25a" ? "§ 25a" : "19 %"} (${t.grund === "zugang_ek" ? "Zugang" : STICHTAG_GRUND[t.grund]}, ${eur(t.ek)})`).join(", ")}` : STICHTAG_GRUND[r.grund];
  // „privat gekauft“ zeigt den echten Topf (Chris 13.12.): angehakt, sobald der Artikel in § 25a liegt, ob nach Regel oder von Hand.
  return { topf: r.topf, grund, privat: r.topf === "25a", vonHand: p || u, regelTopf: regel.topf, teile };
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

/** Einteilung des heutigen Bestands nach der Stichtag-Regel (0 Verkäufe = 19 %, sonst § 25a; gemischte Lose bei Zugängen mit EK); nur lesen. */
export async function loadStichtagPlan(prisma: PrismaClient): Promise<StichtagPlan> {
  const [articles, sold, dates, privatHand, ustHand, entwurf, zug] = await Promise.all([
    prisma.article.findMany({ where: { stock: { gt: 0 } }, select: { id: true, nameRaw: true, stock: true, currentEk: true, setCode: true, createdAt: true }, orderBy: { nameRaw: "asc" } }),
    soldEverByArticle(prisma),
    loadSetDates(prisma),
    loadPrivatGekauft(prisma),
    loadUstGekauft(prisma),
    loadEntwurfTopf(prisma),
    loadZugangsDaten(prisma),
  ]);
  // Topf aus „Karten einstellen“ wie eine Vormerkung (Chris 27.12.: Sammlung 19 %), auch wenn der Artikel auf einem alten Eintrag landet.
  const { privat, ust } = mitEntwurfTopf(privatHand, ustHand, entwurf);
  // Ohne geladene Set-Daten (YGOPRODeck nicht erreichbar) wäre jeder Artikel „Set unbekannt“: dann gilt die Regel ohne Editionen nicht als geprüft.
  const haveDates = Object.keys(dates).length > 0;
  return planStichtag(
    articles.map((a) => {
      const prefix = setPrefix(a.setCode);
      return mitZugang({ id: a.id, name: a.nameRaw, stock: a.stock, soldEver: sold.get(a.id) ?? 0, ek: a.currentEk, setDatum: haveDates ? (prefix ? dates[prefix] ?? null : null) : null, privat: privat.has(a.id), ust: ust.has(a.id), angelegt: berlinTag(a.createdAt) }, zug.get(a.id));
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
 * Stichtag festschreiben: je Artikel mit Bestand ein Los (Topf nach der Stichtag-Regel, EK = aktueller EK); gemischte Artikel ein Los je
 * Teil (Zugänge mit EK als § 25a mit ihrem EK und dem Tag des Einkaufs, Rest nach der Regel). Läuft genau einmal
 * (ein zweiter Aufruf gibt den gespeicherten Stand zurück) und frühestens am 01.01.2027 (Berliner Tag), außer `force` (Tests).
 */
export async function applyStichtag(prisma: PrismaClient, now: Date = new Date(), opts: { force?: boolean } = {}): Promise<StichtagStand | null> {
  const done = await loadStichtagStand(prisma);
  if (done) return done;
  const berlinDay = berlinTag(now);
  if (!opts.force && berlinDay < REGELBESTEUERUNG_AB) return null;
  const plan = await loadStichtagPlan(prisma);
  const data = plan.rows.map((r) => ({ articleId: r.id, topf: r.topf, menge: r.stock, rest: r.stock, ekBrutto: r.ek, herkunft: "stichtag", am: r.am ?? STICHTAG_AM }));
  const stand: StichtagStand = { at: now.toISOString(), summe: plan.summe };
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < data.length; i += 500) await tx.stockLot.createMany({ data: data.slice(i, i + 500) });
    await tx.appSetting.create({ data: { key: STICHTAG_KEY, value: JSON.stringify(stand) } });
    const liste = plan.rows.map((r) => ({ id: r.id, name: r.name, topf: r.topf, grund: r.grund, stueck: r.stock, ek: r.ek }));
    await tx.appSetting.upsert({ where: { key: STICHTAG_LISTE_KEY }, create: { key: STICHTAG_LISTE_KEY, value: JSON.stringify(liste) }, update: { value: JSON.stringify(liste) } });
  });
  return stand;
}

export interface StichtagVergleichZeile {
  id: string;
  name: string;
  /** Bisher: ein Topf für den ganzen Bestand. */
  bisher: { topf: "19" | "25a"; grund: string; stueck: number; ek: number | null };
  jetzt: { topf: "19" | "25a"; grund: string; stueck: number; ek: number | null }[];
  ohneBeleg: boolean;
}

/** Welche Artikel der Plan mit gemischten Losen heute anders einteilt als die alte Regel (ein Topf je Artikel); nur lesen. */
export async function loadStichtagVergleich(prisma: PrismaClient): Promise<{ anzahl: number; ohneBeleg: number; stueck: Record<"19" | "25a", number>; zeilen: StichtagVergleichZeile[] }> {
  const [plan, zug] = await Promise.all([loadStichtagPlan(prisma), loadZugangsDaten(prisma)]);
  const je = new Map<string, StichtagVergleichZeile>();
  const stueck = { "19": 0, "25a": 0 };
  for (const r of plan.rows) {
    if (!r.gemischt) continue;
    let z = je.get(r.id);
    if (!z) {
      // „bisher“ wird unten mit dem heutigen EK des Artikels gerechnet (im Plan steht je Teil der EK des Teils).
      z = { id: r.id, name: r.name, bisher: { topf: "25a", grund: "", stueck: 0, ek: null }, jetzt: [], ohneBeleg: zug.get(r.id)?.ohneBeleg ?? false };
      je.set(r.id, z);
    }
    z.jetzt.push({ topf: r.topf, grund: STICHTAG_GRUND[r.grund], stueck: r.stock, ek: r.ek });
    stueck[r.topf] += r.stock;
  }
  const ids = [...je.keys()];
  const arts = ids.length ? await prisma.article.findMany({ where: { id: { in: ids } }, select: { id: true, currentEk: true, stock: true, createdAt: true } }) : [];
  for (const a of arts) {
    const z = je.get(a.id) as StichtagVergleichZeile;
    const row = plan.rows.find((r) => r.id === a.id) as StichtagArtikel;
    const alt = stichtagTopf(row.soldEver, false, berlinTag(a.createdAt), a.currentEk, false);
    z.bisher = { topf: alt.topf, grund: STICHTAG_GRUND[alt.grund], stueck: a.stock, ek: a.currentEk };
  }
  const zeilen = [...je.values()];
  return { anzahl: zeilen.length, ohneBeleg: zeilen.filter((z) => z.ohneBeleg).length, stueck, zeilen };
}

/**
 * Zugänge ohne EK seit Beginn der Einkaufserfassung (21.11.2026) bei Artikeln, die heute einen EK haben und danach keinen Einkauf bekamen:
 * Kandidaten für verlorene Wareneingänge (Menge kam vor dem EK). Nur lesen, ändert nichts.
 */
export async function loadZugaengeOhneEk(prisma: PrismaClient, ab: Date = new Date("2026-11-21T00:00:00Z")): Promise<{ id: string; name: string; am: string; vorher: number; nachher: number; ekHeute: number | null }[]> {
  const moves = await prisma.stockMovement.findMany({ where: { at: { gte: ab }, ek: null, article: { currentEk: { gt: 0 } } }, orderBy: { at: "asc" }, select: { articleId: true, at: true, before: true, after: true, article: { select: { nameRaw: true, currentEk: true } } } });
  const zu = moves.filter((m) => m.after > m.before);
  if (zu.length === 0) return [];
  const ps = await prisma.purchase.findMany({ where: { articleId: { in: [...new Set(zu.map((m) => m.articleId))] }, date: { gte: ab } }, select: { articleId: true, date: true } });
  return zu
    .filter((m) => !ps.some((p) => p.articleId === m.articleId && Math.abs(p.date.getTime() - m.at.getTime()) < 86_400_000))
    .map((m) => ({ id: m.articleId, name: m.article.nameRaw, am: m.at.toISOString(), vorher: m.before, nachher: m.after, ekHeute: m.article.currentEk }));
}
