import type { PrismaClient } from "@prisma/client";
import { normalizeArticleName } from "../parsing/name";
import { ladeKaeufer, resolveSalesToArticles } from "./persist";

/**
 * Bestellungen, die Billbee nicht mehr liefert, weil Chris sie dort mit einer anderen zusammengefasst hat (oder sie geloescht hat).
 * Die Positionen stecken dann in der Zielbestellung; die alte Bestellung bliebe in LEC als zweite Bestellung stehen und zaehlte
 * Umsatz, Verkauf und Steuer doppelt (Chris, 25.12.2026, Rihan SPWA-DE006).
 *
 * Nichts geht verloren: jede entfernte Bestellung steht samt Positionen im Protokoll (AppSetting `bestellungen.zusammengefuehrt`),
 * und der eBay-Abruf legt sie nicht wieder an.
 */
export const ZUSAMMENGEFUEHRT_KEY = "bestellungen.zusammengefuehrt";
/** So lange hat Billbee Zeit, eine reine eBay-Bestellung selbst zu liefern, bevor das Fehlen als „zusammengefasst“ gilt. */
/** Einmalig zurückgeholt (eBay-Abgleich 27.12.2026): wurde mit einer fremden Bestellung desselben Artikels verwechselt, Betrag steckt in keiner anderen. */
const ZU_UNRECHT_ENTFERNT = new Set(["13-15560-09782"]);
/** Käuferversand der einmalig zurückgeholten Bestellungen (laut eBay), da Billbee sie nicht mehr liefert. */
const VERSAND_ZURUECKGEHOLT: Record<string, number> = { "13-15560-09782": 6.49 };
export const ZUSAMMENGEFUEHRT_KARENZ_STUNDEN = 12;
const MAX_EINTRAEGE = 2000;

export interface ZusammengefuehrtEintrag {
  ref: string;
  /** Gesetzt, wenn die Bestellung zurückgeholt wurde (keine passende Zielbestellung gefunden): zählt dann nicht mehr als zusammengefasst. */
  wiederhergestellt?: string;
  placedAt: string;
  entferntAm: string;
  items: { title: string; qty: number; unitPrice: number }[];
}

export interface ZusammengefuehrtBericht {
  entfernt: string[];
  /** Mehr Kandidaten als erlaubt: Billbee hat vermutlich nur einen Teil geliefert, es wurde nichts entfernt. */
  uebersprungen: boolean;
  /** Verschwundene Bestellungen ohne passende Zielbestellung: nicht entfernt, es kann ein echter Verkauf sein. */
  ohneZiel: string[];
  wiederhergestellt: string[];
}

/** So weit auseinander dürfen Quell- und Zielbestellung liegen. */
const ZIEL_TAGE = 4;

type Pos = { title: string; qty: number };

/** Jede Position der Quelle steckt mit mindestens dieser Menge in der Zielbestellung (gleicher Titel). */
export function istEnthalten(quelle: Pos[], ziel: Pos[]): boolean {
  if (quelle.length === 0) return false;
  const menge = new Map<string, number>();
  for (const z of ziel) menge.set(z.title, (menge.get(z.title) ?? 0) + z.qty);
  const verlangt = new Map<string, number>();
  for (const q of quelle) verlangt.set(q.title, (verlangt.get(q.title) ?? 0) + q.qty);
  return [...verlangt].every(([t, q]) => (menge.get(t) ?? 0) >= q);
}

async function findeZiel(prisma: PrismaClient, ref: string, am: Date, items: Pos[], ausser: Set<string>, kaeufer?: Record<string, string>): Promise<string | null> {
  const von = new Date(am.getTime() - ZIEL_TAGE * 86_400_000);
  const bis = new Date(am.getTime() + ZIEL_TAGE * 86_400_000);
  const k = kaeufer ?? (await ladeKaeufer(prisma));
  const meiner = k[ref];
  const kand = await prisma.shopOrder.findMany({ where: { placedAt: { gte: von, lte: bis }, ref: { not: ref } }, select: { ref: true, items: { select: { title: true, qty: true } } } });
  // Derselbe Käufer: eine gleiche Karte in der Bestellung eines anderen Käufers ist ein eigener Verkauf, kein Beleg.
  const t = kand.find((c) => !ausser.has(c.ref) && istEnthalten(items, c.items) && (!meiner || k[c.ref] === meiner));
  return t?.ref ?? null;
}

export async function ladeZusammengefuehrt(prisma: PrismaClient): Promise<ZusammengefuehrtEintrag[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: ZUSAMMENGEFUEHRT_KEY } });
  if (!row) return [];
  try {
    const v = JSON.parse(row.value);
    return Array.isArray(v) ? (v as ZusammengefuehrtEintrag[]) : [];
  } catch {
    return [];
  }
}

export async function zusammengefuehrteRefs(prisma: PrismaClient): Promise<Set<string>> {
  return new Set((await ladeZusammengefuehrt(prisma)).filter((e) => !e.wiederhergestellt).map((e) => e.ref));
}

/**
 * `geliefert` = alle Bestellnummern, die Billbee im Abruf geliefert hat (auch stornierte), `ab` = Beginn des abgerufenen Zeitraums.
 * Eine Bestellung gilt als zusammengefasst, wenn sie im Zeitraum liegt, Billbee sie nicht liefert und sie entweder schon einmal von
 * Billbee kam (billbeeId) oder aelter als die Karenzzeit ist. Dann fliegt sie aus den Bestellseiten und den Einzelverkaeufen.
 */
export async function raeumeZusammengefuehrteAuf(prisma: PrismaClient, geliefert: Iterable<string>, ab: Date, now: Date = new Date()): Promise<ZusammengefuehrtBericht> {
  const bericht: ZusammengefuehrtBericht = { entfernt: [], uebersprungen: false, ohneZiel: [], wiederhergestellt: [] };
  const da = new Set(geliefert);
  // Zu wenig geliefert: kein Beleg, dass Billbee den ganzen Zeitraum gesehen hat.
  if (da.size < 5) return bericht;
  bericht.wiederhergestellt = await stelleOhneZielWiederHer(prisma, now);
  // Käuferversand nachtragen, solange er fehlt (die Bestellung kommt nicht mehr aus Billbee, ein späterer Abruf überschreibt ihn nicht).
  for (const [ref, versand] of Object.entries(VERSAND_ZURUECKGEHOLT)) await prisma.shopOrder.updateMany({ where: { ref, shippingPaid: null }, data: { shippingPaid: versand } });
  const karenz = new Date(now.getTime() - ZUSAMMENGEFUEHRT_KARENZ_STUNDEN * 3_600_000);
  const imZeitraum = await prisma.shopOrder.findMany({ where: { placedAt: { gte: ab } }, select: { id: true, ref: true, placedAt: true, billbeeId: true, items: { select: { title: true, qty: true, unitPrice: true } } } });
  // Zurückgeholte Bestellungen bleiben: sie sind nie wieder in Billbee zu finden und würden sonst bei jedem Lauf erneut verschwinden.
  const zurueck = new Set((await ladeZusammengefuehrt(prisma)).filter((e) => e.wiederhergestellt).map((e) => e.ref));
  const verschwunden = imZeitraum.filter((o) => !da.has(o.ref) && !zurueck.has(o.ref) && (o.billbeeId !== null || o.placedAt < karenz));
  if (verschwunden.length === 0) return bericht;
  // Schutz vor einem unvollstaendigen Abruf: so viele verschwundene Bestellungen auf einmal sind kein Zusammenfassen.
  if (verschwunden.length > Math.max(25, imZeitraum.length * 0.1)) return { ...bericht, uebersprungen: true };

  // Nur entfernen, was in einer anderen, bleibenden Bestellung steckt (gleiche Titel, mindestens gleiche Menge, nahe am Datum).
  const alleWeg = new Set(verschwunden.map((o) => o.ref));
  const weg: typeof verschwunden = [];
  for (const o of verschwunden) {
    const ziel = await findeZiel(prisma, o.ref, o.placedAt, o.items, alleWeg);
    if (ziel) weg.push(o);
    else bericht.ohneZiel.push(o.ref);
  }
  if (weg.length === 0) return bericht;

  const alt = await ladeZusammengefuehrt(prisma);
  const bekannt = new Set(alt.filter((e) => !e.wiederhergestellt).map((e) => e.ref));
  const neu: ZusammengefuehrtEintrag[] = weg
    .filter((o) => !bekannt.has(o.ref))
    .map((o) => ({ ref: o.ref, placedAt: o.placedAt.toISOString(), entferntAm: now.toISOString(), items: o.items.map((i) => ({ title: i.title, qty: i.qty, unitPrice: i.unitPrice })) }));
  await speichere(prisma, [...alt, ...neu]);

  const refs = weg.map((o) => o.ref);
  await prisma.sale.deleteMany({ where: { orderRef: { in: refs } } });
  await prisma.shopOrder.deleteMany({ where: { ref: { in: refs } } });
  return { ...bericht, entfernt: refs };
}

async function speichere(prisma: PrismaClient, liste: ZusammengefuehrtEintrag[]): Promise<void> {
  const value = JSON.stringify(liste.slice(-MAX_EINTRAEGE));
  await prisma.appSetting.upsert({ where: { key: ZUSAMMENGEFUEHRT_KEY }, create: { key: ZUSAMMENGEFUEHRT_KEY, value }, update: { value } });
}

/**
 * Holt Bestellungen aus dem Protokoll zurück, für die es keine Zielbestellung gibt (erste Fassung entfernte auch ohne Beleg):
 * Bestellung samt Positionen und Einzelverkäufen (`ebay-api`, der Billbee-Abruf ersetzt sie, sobald er die Bestellung liefert).
 */
export async function stelleOhneZielWiederHer(prisma: PrismaClient, now: Date): Promise<string[]> {
  const liste = await ladeZusammengefuehrt(prisma);
  const offen = liste.filter((e) => !e.wiederhergestellt);
  if (offen.length === 0) return [];
  const geholt: string[] = [];
  for (const e of offen) {
    if (await prisma.shopOrder.findUnique({ where: { ref: e.ref }, select: { id: true } })) continue;
    const am = new Date(e.placedAt);
    if (!ZU_UNRECHT_ENTFERNT.has(e.ref) && (await findeZiel(prisma, e.ref, am, e.items, new Set()))) continue;
    const { rows } = await resolveSalesToArticles(prisma, e.items.map((i) => ({ nameNormalized: normalizeArticleName(i.title).normalized, nameRaw: i.title, soldAt: am, qty: i.qty, unitPrice: i.unitPrice, orderRef: e.ref })));
    const eks = new Map((await prisma.article.findMany({ where: { id: { in: rows.map((r) => r.articleId).filter((a): a is string => !!a) } }, select: { id: true, currentEk: true } })).map((a) => [a.id, a.currentEk != null && a.currentEk > 0 ? a.currentEk : null]));
    await prisma.shopOrder.create({
      data: { ref: e.ref, placedAt: am, notifiedAt: now, shippingPaid: VERSAND_ZURUECKGEHOLT[e.ref] ?? null, items: { create: rows.map((r) => ({ articleId: r.articleId, title: r.nameRaw, qty: r.qty, unitPrice: r.unitPrice, ekAtSale: r.articleId ? eks.get(r.articleId) ?? null : null })) } },
    });
    const verkaeufe = rows.flatMap((r) => (r.articleId ? [{ articleId: r.articleId, soldAt: am, qty: r.qty, unitPrice: r.unitPrice, orderRef: e.ref, source: "ebay-api" }] : []));
    if (verkaeufe.length > 0) await prisma.sale.createMany({ data: verkaeufe });
    e.wiederhergestellt = now.toISOString();
    geholt.push(e.ref);
  }
  if (geholt.length > 0) await speichere(prisma, liste);
  return geholt;
}
