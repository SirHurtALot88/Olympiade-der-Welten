/**
 * Einkaufskorb (Hebel 1, Chris 05.12.2026): Die fälligen Nachkäufe (dieselbe Liste wie „Nachbestellen“, `assessReorder`)
 * werden gesammelt und gebündelt bestellt: weniger Porto, weniger Wareneingänge, weniger Belege.
 * Reine Rechnung ohne Datenbank; Laden in `load.ts`.
 */
import { RENNER_MIN_STUECK } from "../report/morning";
import type { ReorderReason } from "../dashboard/reorder";

/** Grenzen der Regel „Korb bestellen“ (Betriebszahlen 2026: Ø 10,71 € je Einkaufsbestellung, 1,15 € Porto). */
export const KORB_REGEL = {
  /** Ab so vielen Positionen lohnt sich die gebündelte Bestellung. */
  minPositionen: 5,
  /** Oder ab dieser Summe zum letzten EK (in €). */
  minSumme: 20,
  /** Oder ein Renner (Mindestverkäufe wie im Morgenbericht, `RENNER_MIN_STUECK`) ist länger als so viele Tage ausverkauft. */
  rennerLeerTage: 7,
  /** Porto je Einkaufsbestellung bei Cardmarket (€). */
  portoJeBestellung: 1.15,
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
}

export interface KorbPosition extends KorbArtikel {
  name: string;
  summe: number;
  renner: boolean;
  /** Fälligkeitsgrund als Text („ausverkauft“, „Mindestbestand“, „Reichweite knapp“). */
  grundText: string;
}

export interface KorbKennzahlen {
  positionen: number;
  stueck: number;
  /** Summe Menge × letzter EK (Positionen ohne EK zählen 0). */
  summe: number;
  /** Positionen ohne bekannten EK. */
  ohneEk: number;
  /** Geschätztes Porto bei Einzelbestellung (Positionen × Porto) und gebündelt (eine Bestellung). */
  portoEinzeln: number;
  portoGebuendelt: number;
  portoErsparnis: number;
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

/** Kartenname ohne „Yu-Gi-Oh!“-Vorsatz und doppelte Leerzeichen. */
export const kartenName = (nameRaw: string): string => nameRaw.replace(/^\s*Yu-Gi-Oh!?\s*/i, "").replace(/\s+/g, " ").trim();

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
    .map((a) => ({ ...a, name: kartenName(a.nameRaw), summe: r2(a.qty * (a.ek ?? 0)), renner: isRenner(a), grundText: GRUND_TEXT[a.grund] }))
    .sort((a, b) => b.summe - a.summe || a.name.localeCompare(b.name, "de"));
  const n = positionen.length;
  const summe = r2(positionen.reduce((s, p) => s + p.summe, 0));
  const portoEinzeln = r2(n * KORB_REGEL.portoJeBestellung);
  const portoGebuendelt = n > 0 ? KORB_REGEL.portoJeBestellung : 0;
  const kennzahlen: KorbKennzahlen = {
    positionen: n,
    stueck: positionen.reduce((s, p) => s + p.qty, 0),
    summe,
    ohneEk: positionen.filter((p) => p.ek === null || p.ek <= 0).length,
    portoEinzeln,
    portoGebuendelt,
    portoErsparnis: r2(portoEinzeln - portoGebuendelt),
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

/** Textliste für Cardmarket (Wants → Liste einfügen): eine Zeile je Position „<Menge> <Kartenname> (<Setcode>)“. */
export function korbTextliste(positionen: Pick<KorbPosition, "qty" | "name" | "setCode">[]): string {
  return positionen.map((p) => `${p.qty} ${p.name}${p.setCode ? ` (${p.setCode})` : ""}`).join("\n");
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
