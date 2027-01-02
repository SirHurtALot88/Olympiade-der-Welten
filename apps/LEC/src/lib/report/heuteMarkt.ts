/**
 * Lader für die Seite „Heute“ (Mockup heute-v2-09-12, Chris 09.12.2026):
 * - Marktliste: alle Änderungen ab 10 % und 0,30 € gegen den zuletzt getrackten Stand (MW alt → neu), mit VK-Schritt je Zeile.
 * - Renner: Bestand 0 zuerst, dann nach Verkäufen in 365 Tagen.
 * - 14-Tage-Leiste mit der Liste je Tag in derselben Zeilenform.
 * Reine Zeilenrechnung (`baueMarktZeile`, `baueRennerKarte`) getrennt vom Laden, damit sie ohne Datenbank testbar ist.
 */
import type { PrismaClient } from "@prisma/client";
import { dayKey } from "../orders/days";
import { rowPriceStep } from "../dashboard/rowPriceStep";
import { loadSortimentCached } from "../dashboard/sortimentCache";
import type { SortimentRow } from "../dashboard/viewModel";
import { isRenner } from "../pricing/priceStep";
import { loadMwVerlaufDaten, type MwAenderung, type MwEkAngaben, type MwTag } from "../market/history";
import { isDone, rennerFuerSeite, type DoneMap, type RennerArticle } from "./morning";
import { loadRennerArticles } from "./load";
import { abweichungsGrund, abweichungsUrteil, rennerHinweis, senkGrundText, tageLeiste, tageZwischen, vkGrund, vorschlagZurEmpfehlung, type Liegezeit, type MarktZeile, type RennerKarte, type TagKachel } from "./marktZeilen";
import { tageSeitVerkaufVonZeile } from "../dashboard/ladenhueter";
import { ABVERKAUF_ARTIKEL } from "../ads/abverkaufMindestsatz";
import { laufenderSichtTest, type SichtParams } from "../experiments/sichtbarkeitStore";
import { cardmarketDirektLink, cardmarketLink, cleanTitle } from "../dashboard/board";
import { cardmarketDirektPfad } from "../market/cardmarketDirekt";
import { rarityFromTitle } from "../market/rarity";
import { NUR_BESTAETIGT } from "../billbee/einkaufStatus";

/** Was die Zeilen aus dem Sortiment brauchen. */
export type HeuteRow = Pick<SortimentRow, "articleId" | "nameRaw" | "codeName" | "setCode" | "rarity" | "active" | "hidden" | "ebayEndedAt" | "delistMarkedAt" | "ebayActive" | "stock" | "listingVk" | "currentEk" | "ek" | "perMonth" | "stockMonthsCover" | "lifecycle" | "market" | "cmPfad" | "sortiment" | "lastSoldAt" | "windows" | "listedDays">;

/**
 * Gehört der Artikel in die Liste „Marktwert bewegt“? Nicht, wenn er ausgeblendet, zum Auslisten vorgemerkt oder bei eBay beendet bzw. nicht mehr aktiv ist
 * (Chris 19.12.2026). Nur ausgefiltert, nichts gelöscht; unbekannte Artikel (nicht im Sortiment) und „eBay-Status unbekannt“ bleiben drin.
 */
export function inHeuteListe(row: Pick<HeuteRow, "hidden" | "ebayEndedAt" | "delistMarkedAt" | "ebayActive"> | undefined): boolean {
  if (!row) return true;
  return !row.hidden && !row.ebayEndedAt && !row.delistMarkedAt && row.ebayActive !== false;
}

export interface ZeilenKontext {
  rows: ReadonlyMap<string, HeuteRow>;
  bilder: Readonly<Record<string, string>>;
  kurven: ReadonlyMap<string, number[]>;
  rennerIds: ReadonlySet<string>;
  done: DoneMap | undefined;
  today: string;
  /** Stückpreis des jüngsten Einkaufs je Artikel (Einkäufe), Rückfall für den EK-Vergleich. */
  letzterEinkauf?: ReadonlyMap<string, number>;
  /** EK, der beim jüngsten Verkauf festgehalten wurde (Bestellposition), letzter Rückfall. */
  ekBeimVerkauf?: ReadonlyMap<string, number>;
}

/** EK-Angaben je Artikel aus dem Sortiment, damit der Verlauf denselben Marktwert rechnet wie der Drawer. */
export function ekAngaben(rows: readonly Pick<HeuteRow, "articleId" | "currentEk" | "market">[]): MwEkAngaben {
  return new Map(rows.map((r) => [r.articleId, { ek: r.currentEk ?? null, avgEk: r.market?.avgEk ?? null, faktor: r.market?.conditionFactor ?? 1 }]));
}

/**
 * Letzter EK als Vergleichswert neben dem Marktwert (Chris 09.12.: „die meisten Artikel haben einen EK“): Artikelstamm-EK, sonst der
 * jüngste Einkauf, sonst der Ø EK aus den Verkäufen (365 Tage), sonst der beim letzten Verkauf festgehaltene EK.
 */
export const letzterEk = (row: HeuteRow | undefined, einkauf: number | undefined, beimVerkauf?: number): number | null => {
  const kandidaten = [row?.currentEk, einkauf, row?.market?.lastEk, row?.ek, beimVerkauf];
  for (const v of kandidaten) if (v != null && v > 0) return v;
  return null;
};

/** Cardmarket-Link wie im Drawer (Chris 11.12.: „die CM-Links laufen heute oft ins Leere“): Direktlink auf die Seltenheit, wo bekannt, sonst die Suche. */
export function safeCm(row: Pick<HeuteRow, "setCode" | "nameRaw" | "codeName"> & { cmPfad?: string | null }): string | null {
  try {
    const pack = cleanTitle(row.nameRaw).pack;
    const pfad = row.cmPfad ?? cardmarketDirektPfad(row.setCode, rarityFromTitle(row.nameRaw)) ?? null;
    return pfad ? cardmarketDirektLink(row, pfad, pack) : cardmarketLink(row, pack);
  } catch {
    return null;
  }
}

/** Vorschläge mit höchstens 1 € Unterschied nur bei einem jetzigen VK von 4,99, 5,99 oder 6,99 € (Chris 30.12.2026); größere Schritte immer. */
export function einEuroSchrittErlaubt(price: number, vorschlag: number): boolean {
  if (Math.abs(vorschlag - price) > 1.005) return true;
  return [4.99, 5.99, 6.99].some((p) => Math.abs(price - p) < 0.005);
}

/** Eine Änderung des Marktwerts als Zeile: VK jetzt und Vorschlag über denselben Preis-Schritt wie Preisrunde und Artikel (gezeigt = gebucht). */
export function baueMarktZeile(a: MwAenderung, ctx: ZeilenKontext): MarktZeile {
  const row = ctx.rows.get(a.articleId);
  const stock = row?.stock ?? a.stock;
  const ps = row && row.active && !row.hidden && stock > 0 ? rowPriceStep(row) : null;
  const price = ps?.price ?? (row?.listingVk != null && row.listingVk > 0 ? row.listingVk : null);
  let vorschlag: number | null = null;
  let grund: string;
  // Unsichere Zuordnung (Rang-Rückfall, Mittelwert, v-Nummer): kein Preisvorschlag, erst die Zuordnung prüfen (MAMS-DE002 v2 Full Art, 30.12.2026)
  const pruefen = a.pruefen || row?.market?.unsicher === true;
  if (pruefen) grund = "erst Zuordnung prüfen";
  else if (!ps) grund = vkGrund({ price, recommended: null, action: null, reason: "", stock });
  else {
    vorschlag = vorschlagZurEmpfehlung(ps.price, ps.recommended, ps.step.action, ps.step.newPrice);
    // Chris 30.12.2026: 1-€-Änderungen nur bei Artikeln mit VK 4,99, 5,99 oder 6,99 €; sonst lohnt der kleine Schritt den Klick nicht.
    if (vorschlag != null && !einEuroSchrittErlaubt(ps.price, vorschlag)) {
      grund = "1-€-Schritt nur bei VK 4,99 bis 6,99 €";
      vorschlag = null;
    } else grund = vkGrund({ price: ps.price, recommended: ps.recommended, action: ps.step.action, reason: ps.step.reason, stock, neu: vorschlag });
  }
  return {
    liegt: row ? liegezeit(row, ctx.today) : null,
    senkGrund: vorschlag != null && price != null && vorschlag < price ? senkGrundText(row?.market?.staleDiscount ?? 0) : null,
    articleId: a.articleId,
    name: a.name.replace(/\s+/g, " ").trim(),
    setCode: row?.setCode ?? null,
    rarity: row?.rarity ?? null,
    stock,
    vorher: a.vorher,
    nachher: a.nachher,
    diffEur: a.diffEur,
    pct: a.pct,
    trend: a.trend,
    gemeldet: a.gemeldet,
    pruefen,
    vk: price,
    vorschlag,
    ek: letzterEk(row, ctx.letzterEinkauf?.get(a.articleId), ctx.ekBeimVerkauf?.get(a.articleId)),
    cm: row ? safeCm(row) : null,
    grund,
    renner: ctx.rennerIds.has(a.articleId) || (!!row && isRenner({ paceMonth: row.perMonth ?? null, coverMonths: row.stockMonthsCover })),
    bild: ctx.bilder[a.articleId] ?? null,
    kurve: ctx.kurven.get(a.articleId) ?? [],
    erledigt: isDone({ key: `markt:${a.articleId}`, kind: "markt" }, ctx.done, ctx.today),
  };
}

/** Tage seit dem letzten Verkauf, bei nie verkauften Karten seit dem Einstellen. Mit Verkäufen, aber ohne Datum: keine Angabe statt einer geschätzten Zahl. */
export function liegezeit(row: Pick<HeuteRow, "lastSoldAt" | "windows" | "listedDays">, today: string): Liegezeit | null {
  if (row.lastSoldAt) return { tage: Math.max(0, tageZwischen(dayKey(new Date(row.lastSoldAt).toISOString()), today)), nie: false };
  if ((row.windows?.all?.qty ?? row.windows?.["365"]?.qty ?? 0) > 0 || row.listedDays == null) return null;
  return { tage: row.listedDays, nie: true };
}

/**
 * Preisprüfung (Chris 29.12.2026: „Vorschläge von Artikeln, wo man zu weit von der VK-Formel entfernt ist, damit nichts zu günstig weggeht oder ewig
 * überteuert ohne Verkäufe bleibt“): aktives Angebot mit Bestand, dessen VK weit von der Empfehlung liegt. `ausgenommen` sind Artikel in laufenden
 * Versuchen oder mit bewusst gesetztem Preis. Gibt null, wenn nichts auffällt. Nur Vorschlag, Chris setzt den Preis.
 */
export function baueAbweichungsZeile(row: HeuteRow, ctx: ZeilenKontext, now: Date): MarktZeile | null {
  if (!row.active || row.stock <= 0 || !inHeuteListe(row)) return null;
  // Ohne verlässlichen Marktwert (0 oder nicht bewertet) keine Empfehlung: sie wäre geraten (LCKC-DE001, 29.12.2026).
  if (!(row.market?.value != null && row.market.value > 0) || row.market.rated === false) return null;
  // Unsichere Zuordnung (Mittelwert mehrerer Drucke, v-Nummer, Rang-Rückfall) oder Marktwert weit vom Katalogwert (Ø 7 Tage): kein Vorschlag (Chris 29.12.2026).
  if (row.market.unsicher) return null;
  const k7 = row.market.cmAvg7 != null ? row.market.cmAvg7 * cleanTitle(row.nameRaw).pack : null;
  if (k7 != null && k7 > 0 && (row.market.value / k7 > 1.3 || row.market.value / k7 < 0.75)) return null;
  const ps = rowPriceStep(row);
  if (!ps) return null;
  const tage = tageSeitVerkaufVonZeile(row, now);
  const ohne = tage ?? row.listedDays ?? null;
  const u = abweichungsUrteil({ price: ps.price, recommended: ps.recommended, action: ps.step.action, ohneVerkaufTage: ohne });
  if (!u || ps.recommended == null) return null;
  const vorschlag = vorschlagZurEmpfehlung(ps.price, ps.recommended, ps.step.action, ps.step.newPrice);
  if (vorschlag == null) return null;
  const mw = row.market?.value ?? 0;
  const z = baueMarktZeile({ articleId: row.articleId, name: row.nameRaw, stock: row.stock, vorher: mw, nachher: mw, pct: 0, gemeldet: false, diffEur: 0, trend: null, pruefen: false }, ctx);
  return { ...z, vorschlag, pct: u.abstandPct, abweichung: u.art, ohneVerkaufTage: ohne, grund: abweichungsGrund(u.art, u.abstandPct, ps.recommended, null), erledigt: false };
}

/** Artikel, die die Preisprüfung in Ruhe lässt: Ladenhüter-Werbung (bewusst abgesenkt), laufender Sichtbarkeitstest, frisch von Hand auf ≥ 15 % gesetzte Anzeigensätze. */
export async function abweichungAusnahmen(prisma: PrismaClient, now: Date): Promise<Set<string>> {
  const aus = new Set<string>(ABVERKAUF_ARTIKEL);
  const test = await laufenderSichtTest(prisma).catch(() => null);
  const arme = (test?.params as unknown as SichtParams | null)?.arme;
  if (arme) for (const ids of Object.values(arme)) for (const id of ids) aus.add(id);
  const seit = new Date(now.getTime() - 30 * 86_400_000);
  const hand = await prisma.adRate.findMany({ where: { since: { gte: seit }, source: { in: ["hand", "test"] }, rate: { gte: 15 } }, select: { articleId: true }, distinct: ["articleId"] }).catch(() => []);
  for (const h of hand) aus.add(h.articleId);
  return aus;
}

/** Eine Renner-Karte aus dem geladenen Artikel; MW, EK und VK aus dem Sortiment, Hinweis aus der heutigen Bewegung. */
export function baueRennerKarte(a: RennerArticle, row: HeuteRow | undefined, heute: MarktZeile | undefined, bilder: Readonly<Record<string, string>>, today: string): RennerKarte {
  return {
    id: a.id,
    name: a.name,
    setCode: a.setCode ?? row?.setCode ?? null,
    rarity: row?.rarity ?? null,
    stock: Math.max(0, a.stock),
    units365: Math.round(a.units365),
    lastSoldAt: a.lastSoldAt,
    leerSeitTage: a.stock <= 0 && a.lastSoldAt ? Math.max(0, tageZwischen(a.lastSoldAt, today)) : null,
    mw: row?.market?.value ?? a.mw ?? null,
    ek: row?.currentEk ?? a.ek ?? null,
    vk: row?.listingVk ?? a.vk ?? null,
    monate: a.monate ?? new Array<number>(12).fill(0),
    bild: bilder[a.id] ?? null,
    cm: row ? safeCm(row) : null,
    hinweis: rennerHinweis(heute),
  };
}

export interface HeuteTag extends TagKachel {
  zeilen: MarktZeile[];
}

export interface HeuteMarkt {
  today: string;
  /** Die Liste „Marktwert bewegt“ von heute (alle Zeilen, Filter und Sortierung macht die Seite). */
  heute: MarktZeile[];
  /** 14 Tage, älteste zuerst, je Tag mit Zeilen (nach |Euro| sortiert). */
  tage: HeuteTag[];
  renner: RennerKarte[];
  /** Preisprüfung: Karten mit Bestand, deren VK weit von der VK-Formel liegt (nicht schon in `heute`), größter Abstand zuerst. */
  abweichungen: MarktZeile[];
  /** Roh-Verlauf für die Kachel „Änderungen in 14 Tagen“. */
  verlauf: MwTag[];
}

/** Fenster der gesammelten Liste „Marktwert bewegt“ (Chris 09.12.2026: „pro Woche … von mir aus auch 14 Tage, ich update nicht täglich“). */
export const MW_SAMMEL_TAGE = 14;

export async function loadHeuteMarkt(prisma: PrismaClient, now: Date, done?: DoneMap): Promise<HeuteMarkt> {
  const today = dayKey(now.toISOString());
  const [sortiment, rennerAlle] = await Promise.all([loadSortimentCached(prisma), loadRennerArticles(prisma, now)]);
  const rows = new Map<string, HeuteRow>(sortiment.rows.map((r) => [r.articleId, r]));
  // Derselbe Marktwert wie im Sortiment/Drawer: letzter EK, Ø EK (doppelt) und Zustandsfaktor gehen mit ein.
  // Abgehakt bzw. VK gesetzt = gecheckt: ab diesem Tag zählt die Änderung neu (Chris 09.12.: „dismissen, damit sie nicht ewig stehen bleiben“).
  const gecheckt = new Map(Object.entries(done ?? {}).filter(([k, d]) => k.startsWith("markt:") && d.kind === "markt").map(([k, d]) => [k.slice("markt:".length), d.day] as const));
  const { tage: verlaufAlle, kurven, gesammelt: gesammeltAlle } = await loadMwVerlaufDaten(prisma, now, MW_SAMMEL_TAGE, ekAngaben(sortiment.rows), gecheckt);
  const sichtbar = (a: { articleId: string }) => inHeuteListe(rows.get(a.articleId));
  const gesammelt = gesammeltAlle.filter(sichtbar);
  const verlauf = verlaufAlle.map((t) => {
    const l = t.aenderungen.filter(sichtbar);
    return { ...t, aenderungen: l, hoch: l.filter((x) => x.pct > 0).length, runter: l.filter((x) => x.pct < 0).length };
  });
  const renner = rennerFuerSeite(rennerAlle, now.getTime());
  // Jüngster Einkauf je Artikel der Liste (Chris 09.12.: „sehe keinen letzten EK“, wenn der Billbee-EK fehlt).
  const ids = [...new Set([...gesammelt.map((g) => g.articleId), ...verlauf.flatMap((t) => t.aenderungen.map((x) => x.articleId))])];
  const [einkaeufe, positionen] = ids.length
    ? await Promise.all([
        prisma.purchase.findMany({ where: { ...NUR_BESTAETIGT, articleId: { in: ids }, unitEk: { gt: 0 } }, orderBy: { date: "desc" }, distinct: ["articleId"], select: { articleId: true, unitEk: true } }),
        prisma.shopOrderItem.findMany({ where: { articleId: { in: ids }, ekAtSale: { gt: 0 } }, orderBy: { order: { placedAt: "desc" } }, distinct: ["articleId"], select: { articleId: true, ekAtSale: true } }),
      ])
    : [[], []];
  const letzterEinkauf = new Map(einkaeufe.map((e) => [e.articleId, e.unitEk]));
  const ekBeimVerkauf = new Map(positionen.flatMap((p) => (p.articleId && p.ekAtSale ? [[p.articleId, p.ekAtSale] as const] : [])));
  const ctx: ZeilenKontext = { rows, bilder: sortiment.imageVersions, kurven, rennerIds: new Set(rennerAlle.map((r) => r.id)), done, today, letzterEinkauf, ekBeimVerkauf };
  const nachEuro = (l: MarktZeile[]) => l.sort((x, y) => Math.abs(y.diffEur) - Math.abs(x.diffEur));
  const kacheln = tageLeiste(verlauf, today);
  const tage: HeuteTag[] = kacheln.map((k) => ({ ...k, zeilen: nachEuro((verlauf.find((t) => t.day === k.day)?.aenderungen ?? []).map((a) => baueMarktZeile(a, ctx))) }));
  // Die Liste „Marktwert bewegt“: je Karte EINE Zeile über die letzten 14 Tage (Chris 09.12.: „gesammelt, keine Artikel doppelt“).
  const heute = nachEuro(gesammelt.map((a) => ({ ...baueMarktZeile(a, ctx), seit: a.vorherTag, erledigt: false })));
  const heuteBy = new Map(heute.map((z) => [z.articleId, z]));
  const ausnahmen = await abweichungAusnahmen(prisma, now);
  const abweichungen = [...rows.values()]
    .filter((r) => !heuteBy.has(r.articleId) && !ausnahmen.has(r.articleId) && !isDone({ key: `markt:${r.articleId}`, kind: "markt" }, done, today))
    .flatMap((r) => baueAbweichungsZeile(r, ctx, now) ?? [])
    .sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct));
  return { today, heute, tage, renner: renner.map((a) => baueRennerKarte(a, rows.get(a.id), heuteBy.get(a.id), sortiment.imageVersions, today)), abweichungen, verlauf };
}
