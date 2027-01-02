import type { PrismaClient } from "@prisma/client";
import { topfFuerZugang, type Topf } from "./lots";
import { loadEntwurfTopf, mitEntwurfTopf } from "./entwurfTopf";
import { loadPrivatGekauft, loadStichtagStand, loadUstGekauft, STICHTAG_AM } from "./lotsDb";
import { NUR_BESTAETIGT } from "../billbee/einkaufStatus";

/**
 * Bestandszugänge ab 01.01.2027 als Lose (Regeln von Chris, 08.12.2026):
 * - neu eingelesene Artikel (in LEC angelegt nach dem Stichtag, noch ohne Los): Topf 19 („neue Artikel aus Displays“);
 * - Nachkauf eines bekannten Artikels (ein Einkauf aus dem Billbee-Abgleich): § 25a, außer Chris stellt das Los auf 19 %.
 * Nur echte Zugänge (Einkauf oder neuer Artikel) werden Lose; ein bloßes Auseinanderlaufen von Bestand und Losen erzeugt nie ein Los,
 * damit kein Phantom-§-25a-Los entsteht (lieber zu viel Steuer als zu wenig).
 */
export async function abgleichLose(prisma: PrismaClient): Promise<{ neu: number; nachkauf: number }> {
  if (!(await loadStichtagStand(prisma))) return { neu: 0, nachkauf: 0 };
  let neu = 0;
  let nachkauf = 0;

  // Vorgemerkt „von privat gekauft“: neue Artikel kommen dann in § 25a statt 19 (Chris 09.12.).
  // Von Hand „mit USt-Rechnung“: neue Artikel bleiben 19 %, auch mit EK (EK-Regel 13.12.).
  const [privatHand, ustHand, entwurf] = await Promise.all([loadPrivatGekauft(prisma), loadUstGekauft(prisma), loadEntwurfTopf(prisma)]);
  // Über „Karten einstellen“ eingestellte Karten: Topf des Entwurfs (19 % aus der Sammlung), auch bei Billbee-Import nach dem 01.01.
  const { privat, ust } = mitEntwurfTopf(privatHand, ustHand, entwurf);
  // 1. Einkäufe seit dem Stichtag, die noch kein Los haben.
  const purchases = await prisma.purchase.findMany({ where: { ...NUR_BESTAETIGT, date: { gte: STICHTAG_AM } }, orderBy: { date: "asc" }, select: { id: true, articleId: true, qty: true, unitEk: true, date: true, article: { select: { createdAt: true } } } });
  if (purchases.length > 0) {
    const used = new Set((await prisma.stockLot.findMany({ where: { purchaseId: { in: purchases.map((p) => p.id) } }, select: { purchaseId: true } })).map((l) => l.purchaseId));
    for (const p of purchases) {
      if (used.has(p.id) || p.qty <= 0) continue;
      const hasLots = (await prisma.stockLot.count({ where: { articleId: p.articleId } })) > 0;
      const z = topfFuerZugang({ neuerArtikel: !hasLots && p.article.createdAt >= STICHTAG_AM, privat: privat.has(p.articleId), ausdruecklich19: ust.has(p.articleId), ek: p.unitEk });
      await prisma.stockLot.create({ data: { articleId: p.articleId, topf: z.topf, menge: p.qty, rest: p.qty, ekBrutto: p.unitEk > 0 ? p.unitEk : null, herkunft: z.herkunft, purchaseId: p.id, am: p.date } });
      if (z.herkunft === "neu" || z.herkunft === "neu_ek") neu++;
      else nachkauf++;
    }
  }

  // 2. Neu eingelesene Artikel mit Bestand, aber ohne Los (ihr erster Bestand ist kein Einkauf im Abgleich).
  const fresh = await prisma.article.findMany({ where: { createdAt: { gte: STICHTAG_AM }, stock: { gt: 0 }, stockLots: { none: {} } }, select: { id: true, stock: true, currentEk: true, createdAt: true } });
  for (const a of fresh) {
    const z = topfFuerZugang({ neuerArtikel: true, privat: privat.has(a.id), ausdruecklich19: ust.has(a.id), ek: a.currentEk });
    await prisma.stockLot.create({ data: { articleId: a.id, topf: z.topf, menge: a.stock, rest: a.stock, ekBrutto: a.currentEk, herkunft: z.herkunft, am: a.createdAt } });
    if (z.herkunft === "neu" || z.herkunft === "neu_ek") neu++;
    else nachkauf++;
  }
  return { neu, nachkauf };
}

export interface ZugangZeile {
  id: string;
  articleId: string;
  name: string;
  topf: Topf;
  herkunft: string;
  menge: number;
  rest: number;
  am: string;
  /** Einkaufspreis je Stück brutto; null = fehlt. */
  ekBrutto: number | null;
  /** Wann Chris den Topf bestätigt hat (ISO), falls je; keine Pflicht mehr (Chris 02.01.2027: LEC setzt § 25a selbst). */
  bestaetigt: string | null;
}

/** Zugänge seit dem Stichtag (für die Steuerseite): offene zuerst, dann die neuesten. */
export async function loadZugaenge(prisma: PrismaClient, take = 200): Promise<ZugangZeile[]> {
  const sel = { id: true, articleId: true, topf: true, herkunft: true, menge: true, rest: true, am: true, ekBrutto: true, topfBestaetigt: true, article: { select: { nameRaw: true } } } as const;
  const [offen, rest] = await Promise.all([
    prisma.stockLot.findMany({ where: { herkunft: { not: "stichtag" }, menge: { gt: 0 }, topfBestaetigt: null }, orderBy: { am: "asc" }, take, select: sel }),
    prisma.stockLot.findMany({ where: { herkunft: { not: "stichtag" }, menge: { gt: 0 }, topfBestaetigt: { not: null } }, orderBy: { am: "desc" }, take, select: sel }),
  ]);
  return [...offen, ...rest].slice(0, Math.max(take, offen.length)).map((r) => ({
    id: r.id,
    articleId: r.articleId,
    name: r.article.nameRaw,
    topf: r.topf === "25a" ? "25a" : "19",
    herkunft: r.herkunft,
    menge: r.menge,
    rest: r.rest,
    am: r.am.toISOString(),
    ekBrutto: r.ekBrutto,
    bestaetigt: r.topfBestaetigt ? r.topfBestaetigt.toISOString() : null,
  }));
}

/** Bedingung „Zugang ohne EK“: § 25a-Los ohne Einkaufspreis (die ganze Einnahme würde Differenz, also zu viel Steuer). Topf 19 ohne EK (Display-Ware) ist Regel. */
export const OHNE_EK_WHERE = { herkunft: { not: "stichtag" }, topf: "25a", ekBrutto: null } as const;

/**
 * Wareneingänge, die Chris ansehen sollte: § 25a-Zugänge ohne EK (Anzahl und jüngstes Los, für den Eintrag auf „Heute“).
 * Den Topf bestätigt niemand mehr: § 25a gilt von selbst, 19 % nur mit angehängter Rechnung mit Umsatzsteuer.
 */
export async function loadOffeneZugaenge(prisma: PrismaClient): Promise<{ anzahl: number; neuestesId: string | null; unbestaetigt?: number; verkauft?: number }> {
  const [anzahl, neu, unbestaetigt] = await Promise.all([prisma.stockLot.count({ where: OHNE_EK_WHERE }), prisma.stockLot.findFirst({ where: OHNE_EK_WHERE, orderBy: { createdAt: "desc" }, select: { id: true } }), prisma.purchase.count({ where: { status: "unbestaetigt", qty: { gt: 0 } } })]);
  // Unbestätigte Zugänge (Bestandsanstieg ohne erkennbare Lieferung) warten auf Chris' Entscheidung, sie stehen mit auf „Heute“.
  // Davon schon verkauft (ein Stück des Artikels ging nach dem Anstieg raus): dringend, die Steuer hängt an der Entscheidung.
  const offene = unbestaetigt > 0 ? await prisma.purchase.findMany({ where: { status: "unbestaetigt", qty: { gt: 0 } }, select: { articleId: true, date: true } }) : [];
  let verkauft = 0;
  for (const o of offene) if ((await prisma.sale.count({ where: { articleId: o.articleId, soldAt: { gt: o.date } } })) > 0) verkauft++;
  return { anzahl, neuestesId: neu?.id ?? null, unbestaetigt, verkauft };
}

/** Herkunft nach dem Umstellen: neue Artikel bleiben „neu“ (19 %) bzw. werden „hand“ (privat, § 25a); Nachkäufe „nachkauf_19“ bzw. „nachkauf“. */
export function herkunftNach(alt: string, topf: Topf): string {
  if (alt === "neu" || alt === "hand" || alt === "neu_ek") return topf === "19" ? "neu" : "hand";
  return topf === "19" ? "nachkauf_19" : "nachkauf";
}

/**
 * Topf eines Zugangs-Loses setzen und bestätigen (Pflicht beim Wareneingang, Review 13.12.2026): Rechnung mit ausgewiesener USt → 19 %,
 * ohne (privat, Kleinunternehmer, Händler mit § 25a) → § 25a. Stichtag-Lose bleiben fest. Schon verkaufte Stücke behalten die Zuteilung,
 * mit der sie abgerechnet wurden; gibt deshalb auch zurück, wie viele Stücke schon weg sind.
 */
export async function setzeTopf(prisma: PrismaClient, lotId: string, topf: Topf, now: Date = new Date()): Promise<{ ok: boolean; verkauft: number }> {
  const lot = await prisma.stockLot.findUnique({ where: { id: lotId }, select: { herkunft: true, menge: true, rest: true } });
  if (!lot || lot.herkunft === "stichtag") return { ok: false, verkauft: 0 };
  await prisma.stockLot.update({ where: { id: lotId }, data: { topf, herkunft: herkunftNach(lot.herkunft, topf), topfBestaetigt: now } });
  return { ok: true, verkauft: Math.max(0, lot.menge - lot.rest) };
}
