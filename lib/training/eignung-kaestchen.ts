/**
 * EIGNUNGS-KÄSTCHEN im Training (Chris, 19.12.): Die Eignung in einer Disziplin steht in einem kleinen Kästchen, dessen Farbe sagt, wie gut sie ist
 * (Vorbild Football Manager: je weiter vom Mittelfeld weg, desto kräftiger das Kästchen). Reine Anzeige, keine Wertung.
 *
 * Skala „Absolut“ (Farbkonzept PR #2578): verglichen wird mit ALLEN Spielern im Spiel, je Disziplin. Sieben Stufen, Anteile 10/10/10/40/10/10/10 %:
 *   1 Spitze (blau, gefüllt) · 2 Sehr stark (grün, gefüllt) · 3 Stark (grün, Rahmen) · 4 Mittelfeld (gelb, nur Zahl)
 *   5 Schwächer (orange, Rahmen) · 6 Schwach (orange, gefüllt) · 7 Sehr schwach (rot, gefüllt)
 * Die fünf Farben und ihre Anteile (10/20/40/20/10) sind die der zentralen `stufen-farbe.ts`; hier kommen nur die Halbstufen dazu.
 * Die Farbtöne selbst stehen als Tokens `--stufe-*` in `app/globals.css`, nie als Hex-Wert in dieser Datei.
 */
import type { Player } from "@/lib/data/olyDataTypes";
import { STUFEN_ANTEILE, STUFEN_QUANTILE, type StufenFarbe } from "@/lib/foundation/stufen-farbe";

export type KaestchenArt = "voll" | "rahmen" | "zahl";

export type EignungsStufe = {
  /** 1 (Spitze) bis 7 (sehr schwach). */
  stufe: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  farbe: StufenFarbe;
  art: KaestchenArt;
  name: string;
};

const STUFEN: readonly EignungsStufe[] = [
  { stufe: 1, farbe: "blau", art: "voll", name: "Spitze" },
  { stufe: 2, farbe: "gruen", art: "voll", name: "Sehr stark" },
  { stufe: 3, farbe: "gruen", art: "rahmen", name: "Stark" },
  { stufe: 4, farbe: "gelb", art: "zahl", name: "Mittelfeld" },
  { stufe: 5, farbe: "orange", art: "rahmen", name: "Schwächer" },
  { stufe: 6, farbe: "orange", art: "voll", name: "Schwach" },
  { stufe: 7, farbe: "rot", art: "voll", name: "Sehr schwach" },
];

/** Untergrenzen der Stufen 6, 5, 4 (= unter Mittelfeld) und 3, 2, 1 (aufsteigend): 10 %, 20 %, 30 %, 70 %, 80 %, 90 %. */
export type EignungsSchwellen = readonly [number, number, number, number, number, number];

const HALB = STUFEN_ANTEILE.blau; // 0,1: eine Halbstufe ist so groß wie der Blau-Anteil
const QUANTILE: readonly number[] = [
  STUFEN_QUANTILE[0],
  STUFEN_QUANTILE[0] + HALB,
  STUFEN_QUANTILE[1],
  STUFEN_QUANTILE[2],
  STUFEN_QUANTILE[2] + HALB,
  STUFEN_QUANTILE[3],
];

/** Schwellen aus einem Wertepool; `null` bei weniger als 5 Werten oder ohne Spreizung (dann keine Farbe, keine Erfindung). */
export function eignungsSchwellenAusPool(pool: ReadonlyArray<number | null | undefined>): EignungsSchwellen | null {
  const werte = pool.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (werte.length < 5 || werte[0] === werte[werte.length - 1]) return null;
  const n = werte.length;
  const s = (q: number) => werte[Math.min(n - 1, Math.floor(n * q))]!;
  return QUANTILE.map(s) as unknown as EignungsSchwellen;
}

/** Stufe eines Werts; `null` ohne Wert oder ohne Schwellen. */
export function eignungsStufe(wert: number | null | undefined, schwellen: EignungsSchwellen | null | undefined): EignungsStufe | null {
  if (typeof wert !== "number" || !Number.isFinite(wert) || !schwellen) return null;
  if (wert >= schwellen[5]) return STUFEN[0]!;
  if (wert >= schwellen[4]) return STUFEN[1]!;
  if (wert >= schwellen[3]) return STUFEN[2]!;
  if (wert >= schwellen[2]) return STUFEN[3]!;
  if (wert >= schwellen[1]) return STUFEN[4]!;
  if (wert >= schwellen[0]) return STUFEN[5]!;
  return STUFEN[6]!;
}

const cache = new WeakMap<readonly Player[], Map<string, EignungsSchwellen | null>>();

/** Schwellen einer Disziplin aus allen Spielern; je Spielerliste zwischengespeichert (die Heatmap fragt sie je Spieler und Modus neu). */
export function eignungsSchwellenFuerDisziplin(spieler: readonly Player[], disziplinId: string): EignungsSchwellen | null {
  let je = cache.get(spieler);
  if (!je) {
    je = new Map();
    cache.set(spieler, je);
  }
  if (!je.has(disziplinId)) {
    je.set(disziplinId, eignungsSchwellenAusPool(spieler.map((p) => p.disciplineRatings?.[disziplinId])));
  }
  return je.get(disziplinId) ?? null;
}

/** Komfort: Stufe der Eignung eines Spielers in einer Disziplin, verglichen mit allen Spielern. */
export function eignungsStufeFuer(spieler: readonly Player[], disziplinId: string, wert: number | null | undefined): EignungsStufe | null {
  return eignungsStufe(wert, eignungsSchwellenFuerDisziplin(spieler, disziplinId));
}
