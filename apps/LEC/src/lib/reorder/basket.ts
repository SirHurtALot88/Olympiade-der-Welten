/**
 * Einkaufskorb (Hebel 1, Chris 05.12.2026): Die fälligen Nachkäufe (dieselbe Liste wie „Nachbestellen“, `assessReorder`)
 * werden gesammelt und gebündelt bestellt: weniger Porto, weniger Wareneingänge, weniger Belege.
 * Reine Rechnung ohne Datenbank; Laden in `load.ts`.
 */
import { RENNER_MIN_STUECK } from "../report/morning";
import type { ReorderReason } from "../dashboard/reorder";
import { cardmarketCode, cleanTitle } from "../dashboard/board";

/** Bestellmenge, wenn die Nachbestell-Regel keine Menge empfiehlt: EINE Vorgabe fuer Korb und Bestellseiten (Standardmenge der Kostenrechnung). */
export const NACHBESTELL_STANDARDMENGE = 3;

/** Grenzen der Regel „Korb bestellen“ (Betriebszahlen 2026: Ø 10,71 € je Einkaufsbestellung, 1,15 € Porto). */
export const KORB_REGEL = {
  /** Ab so vielen Positionen lohnt sich die gebündelte Bestellung. */
  minPositionen: 5,
  /** Oder ab dieser Summe zum letzten EK (in €). */
  minSumme: 20,
  /** Oder ein Renner (Mindestverkäufe wie im Morgenbericht, `RENNER_MIN_STUECK`) ist länger als so viele Tage ausverkauft. */
  rennerLeerTage: 7,
  /** Porto je Einkaufsbestellung bei Cardmarket (€): je VERKAEUFER faellt ein Porto an. */
  portoJeBestellung: 1.15,
  /** Durchschnittlicher Warenwert je Cardmarket-Beleg 2026 (Chris, Lexoffice: 753 Belege, Ø 10,71 €): Annahme, wie viele Verkaeufer der Korb braucht. */
  belegWert: 10.71,
} as const;

export interface KorbArtikel {
  id: string;
  /** Name wie in Billbee (mit „Yu-Gi-Oh!“-Vorsatz). */
  nameRaw: string;
  setCode: string | null;
  /** Bestellmenge aus `assessReorder`. */
  qty: number;
  /** Letzter EK je Stück; null = unbekannt. */
  ek: number | null;
  grund: ReorderReason;
  /** Verkaufte Stück in 365 Tagen. */
  units365: number;
  stock: number;
  /** Tage ohne Bestand (nur bei Bestand 0), null = nicht ausverkauft oder unbekannt. */
  leerSeitTagen: number | null;
  cardmarketUrl: string | null;
  /** Preis beim Nachkauf (Preis-Schritt P6), null = kein Vorschlag. */
  nachkaufPreis: number | null;
  /** Marktwert je Stück als Näherung, wenn der EK fehlt; null = unbekannt. */
  ekSchaetzung?: number | null;
}

export interface KorbPosition extends KorbArtikel {
  name: string;
  /** Karten je Stück der Position (3x-Pack = 3), sonst 1. */
  pack: number;
  /** Summe rechnet mit dem Marktwert statt dem EK. */
  ekGeschaetzt: boolean;
  summe: number;
  renner: boolean;
  /** Fälligkeitsgrund als Text („ausverkauft“, „Mindestbestand“, „Reichweite knapp“). */
  grundText: string;
}

export interface KorbKennzahlen {
  positionen: number;
  stueck: number;
  /** Summe Menge × letzter EK (ohne EK: Marktwert, siehe `geschaetzt`; ganz ohne Wert zählt die Position 0). */
  summe: number;
  /** Positionen ohne EK, deren Summe mit dem Marktwert gerechnet ist. */
  geschaetzt: number;
  /** Positionen ohne EK und ohne Marktwert (zählen 0). */
  ohneEk: number;
  /** Verkäufer, die der Korb mindestens (1) und höchstens (jede Position ein eigener) braucht; angenommen: Summe ÷ Ø-Beleg. */
  verkaeuferAngenommen: number;
  /** Geschätztes Porto bei Einzelbestellung (jede Position ein Porto), gebündelt nach Annahme und im besten Fall (ein Verkäufer). */
  portoEinzeln: number;
  portoGebuendelt: number;
  portoGebuendeltMin: number;
  /** Ersparnis gegenüber Einzelbestellungen: nach Annahme und höchstens (ein Verkäufer). */
  portoErsparnis: number;
  portoErsparnisMax: number;
}

export interface KorbEntscheidung {
  bestellen: boolean;
  /** Warum (bei „ja“) bzw. was noch fehlt (bei „noch nicht“). */
  grund: string;
}

export interface Korb {
  positionen: KorbPosition[];
  kennzahlen: KorbKennzahlen;
  entscheidung: KorbEntscheidung;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const eurText = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

/** Kartenname ohne „Yu-Gi-Oh!“-Vorsatz, Pack-Vorsatz („3x“), Setcode, Seltenheit und Zustand (wie auf dem Board). */
export const kartenName = (nameRaw: string): string => cleanTitle(nameRaw.replace(/[\s,]+(?:DE|EN)\s*$/i, "")).name;

const GRUND_TEXT: Record<ReorderReason, string> = { mindestbestand: "Mindestbestand", ausverkauft: "ausverkauft", reichweite: "Reichweite knapp" };

/** Tage, seit denen der Bestand 0 ist: letzter Wechsel auf 0 aus den Bestandsbewegungen, sonst ab dem letzten Verkauf. */
export function leerSeitTagen(stock: number, moves: { at: Date | string; before: number; after: number }[], lastSoldAt: Date | string | null | undefined, now: Date): number | null {
  if (stock > 0) return null;
  const zuNull = moves.filter((m) => m.after <= 0 && m.before > 0).map((m) => new Date(m.at).getTime());
  const seit = zuNull.length ? Math.max(...zuNull) : lastSoldAt ? new Date(lastSoldAt).getTime() : null;
  if (seit === null || Number.isNaN(seit)) return null;
  return Math.max(0, Math.floor((now.getTime() - seit) / 86_400_000));
}

const isRenner = (a: Pick<KorbArtikel, "units365">) => a.units365 >= RENNER_MIN_STUECK;

/** Der Korb: Positionen, Kennzahlen und die Entscheidung „Korb bestellen“. */
export function baueKorb(artikel: KorbArtikel[]): Korb {
  const positionen: KorbPosition[] = artikel
    .filter((a) => a.qty > 0)
    .map((a) => {
      const echt = a.ek !== null && a.ek > 0;
      const ekGeschaetzt = !echt && a.ekSchaetzung != null && a.ekSchaetzung > 0;
      const je = echt ? (a.ek as number) : ekGeschaetzt ? (a.ekSchaetzung as number) : 0;
      return { ...a, name: kartenName(a.nameRaw), pack: cleanTitle(a.nameRaw).pack, ekGeschaetzt, summe: r2(a.qty * je), renner: isRenner(a), grundText: GRUND_TEXT[a.grund] };
    })
    .sort((a, b) => b.summe - a.summe || a.name.localeCompare(b.name, "de"));
  const n = positionen.length;
  const summe = r2(positionen.reduce((s, p) => s + p.summe, 0));
  // Cardmarket versendet je Verkäufer: ein Korb mit n Positionen braucht mindestens 1, höchstens n Verkäufer. Wie viele es sind, weiß erst der Einkaufsassistent;
  // angenommen wird ein Beleg je Ø-Belegwert (Chris' Betriebszahlen), gedeckelt auf n.
  const verkaeuferAngenommen = n === 0 ? 0 : Math.min(n, Math.max(1, Math.ceil(summe / KORB_REGEL.belegWert)));
  const portoEinzeln = r2(n * KORB_REGEL.portoJeBestellung);
  const portoGebuendelt = r2(verkaeuferAngenommen * KORB_REGEL.portoJeBestellung);
  const portoGebuendeltMin = n > 0 ? KORB_REGEL.portoJeBestellung : 0;
  const kennzahlen: KorbKennzahlen = {
    positionen: n,
    stueck: positionen.reduce((s, p) => s + p.qty, 0),
    summe,
    geschaetzt: positionen.filter((p) => p.ekGeschaetzt).length,
    ohneEk: positionen.filter((p) => !p.ekGeschaetzt && (p.ek === null || p.ek <= 0)).length,
    verkaeuferAngenommen,
    portoEinzeln,
    portoGebuendelt,
    portoGebuendeltMin,
    portoErsparnis: r2(portoEinzeln - portoGebuendelt),
    portoErsparnisMax: r2(portoEinzeln - portoGebuendeltMin),
  };
  return { positionen, kennzahlen, entscheidung: entscheide(positionen, kennzahlen) };
}

/** Regel „Korb bestellen“: ≥ 5 Positionen ODER Summe ≥ 20 € ODER ein Renner länger als 7 Tage ausverkauft. */
export function entscheide(positionen: KorbPosition[], k: Pick<KorbKennzahlen, "positionen" | "summe">): KorbEntscheidung {
  if (k.positionen === 0) return { bestellen: false, grund: "nichts fällig" };
  const gruende: string[] = [];
  if (k.positionen >= KORB_REGEL.minPositionen) gruende.push(`${k.positionen} Positionen`);
  // Auf Cent gerundet, damit 19,99 € knapp nicht reicht und 20,00 € reicht.
  if (Math.round(k.summe * 100) >= KORB_REGEL.minSumme * 100) gruende.push(eurText(k.summe));
  for (const p of positionen) {
    if (p.renner && p.stock <= 0 && p.leerSeitTagen !== null && p.leerSeitTagen > KORB_REGEL.rennerLeerTage) gruende.push(`Renner ${p.name} seit ${p.leerSeitTagen} Tagen leer`);
  }
  if (gruende.length) return { bestellen: true, grund: gruende.join(", ") };
  return { bestellen: false, grund: `erst ab ${KORB_REGEL.minPositionen} Positionen oder ${KORB_REGEL.minSumme} € (jetzt ${k.positionen} ${k.positionen === 1 ? "Position" : "Positionen"}, ${eurText(k.summe)})` };
}

/**
 * Textliste für Cardmarket (Wants → Liste einfügen): eine Zeile je Position „<Karten> <Kartenname> (<Setcode>)“. Die Kartenzahl ist Menge × Pack
 * (3 Stück eines 3x-Packs = 9 Einzelkarten), der Name ohne „3x“-Vorsatz, „Yu-Gi-Oh!“, Setcode, Seltenheit und Zustand, der Setcode genau einmal und ohne
 * Sprachkürzel (Cardmarket findet „TOCH-029“, nicht „TOCH-DE029“, siehe docs/enterich-cards/CARDMARKET_DIREKTLINKS.md).
 */
export function korbTextliste(positionen: Pick<KorbPosition, "qty" | "name" | "setCode" | "pack">[]): string {
  return positionen.map((p) => `${p.qty * (p.pack ?? 1)} ${p.name}${p.setCode ? ` (${cardmarketCode(p.setCode)})` : ""}`).join("\n");
}

/** Kurzfassung für den Morgenbericht; nur wenn „Korb bestellen“ gilt. */
export interface KorbStand {
  positionen: number;
  summe: number;
  grund: string;
}
export function korbStand(korb: Korb): KorbStand | null {
  return korb.entscheidung.bestellen ? { positionen: korb.kennzahlen.positionen, summe: korb.kennzahlen.summe, grund: korb.entscheidung.grund } : null;
}
