/**
 * DAUER NACH KADERGROESSE (30.11., docs/design/dauer-nach-kadergroesse-30-11.md).
 *
 * Chris 30.11.: jede Disziplin dauert beim VOLLEN Kader (6) 3 bis 5 Minuten (Ziel um 4), bei natuerlicher Abspielgeschwindigkeit -- also mehr
 * INHALT statt Zeitlupe (Runden, Partien, Programme). Mit weniger Spielern ist ein Spiel entsprechend kuerzer und wird NICHT gestreckt:
 * die Blockzahl ist fuer jedes k die des vollen Kaders. Tabelle im Motor: `DAUER_BLOECKE`
 * (public/mockups/battle-mode.engine.js), hier gespiegelt; ein Waechter-Test vergleicht beide.
 *
 * ZWEI REGELN: "neu" Bloecke nach k, "alt" Stand vor dem 30.11. (bit-gleich, Fingerabdruck `DAUER-ALT`).
 * EIN STEMPEL im Spielstand (`seasonState.dauerRegel`, `{ seasonId, regel }`), gesetzt beim Anlegen eines Spiels und beim Saisonwechsel
 * (`stempleDauerRegel`). Neues Spiel ab Saison 1, laufender Spielstand ab dem NAECHSTEN Saisonwechsel, gebuchte Spieltage behalten ihre
 * Regel. Host, Chromium-Runner und Node-Motor lesen `dauerRegelFuer()` und reichen sie im Kader-Umschlag als `formatByDisciplineId.dauer`.
 *
 * SCHALTER (nur Server; im Browser `NEXT_PUBLIC_OLY_DAUER_REGEL`):
 *   OLY_DAUER_REGEL nicht gesetzt | "neu" | "an"   neue Saisons mit Bloecken nach k (Vorgabe)
 *   "alt" | "aus" | "0" | "false"                  neue Saisons wie vor dem 30.11.
 *   "aus-sofort"                                   Notbremse: jeder Rechenweg rechnet sofort "alt"
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { buehneInhaltFuer, istBuehneInhaltDisziplin } from "@/lib/resolve/buehne-inhalt";
import dauerWertFaktorJson from "@/data/generated/dauer-wert-faktor.json";

export type DauerRegel = "alt" | "neu";
export type DauerSchalter = DauerRegel | "aus-sofort";
export type DauerStempel = { seasonId: string; regel: DauerRegel };

/** Die Disziplinen, die ihre Blockzahl nach k richten (Spiegel von `DAUER_BLOECKE` im Motor). */
export const DAUER_DISZIPLINEN = ["showcase", "speed-schach", "eiskunstlauf", "fechten", "tennis"] as const;
export type DauerDisziplin = (typeof DAUER_DISZIPLINEN)[number];

/**
 * [Bloecke] bzw. [Bloecke, Durchgaenge je Block] -- fuer JEDE Kadergroesse dieselbe Zahl (Chris 30.11.: das Band gilt beim vollen Kader; mit
 * weniger Spielern ist ein Spiel entsprechend kuerzer und wird nicht gestreckt).
 */
export const DAUER_BLOECKE: Readonly<Record<DauerDisziplin, readonly number[]>> = {
  showcase: [4],
  "speed-schach": [3],
  eiskunstlauf: [3],
  fechten: [2],
  tennis: [3, 4],
};

export function istDauerDisziplin(d: string | null | undefined): d is DauerDisziplin {
  return !!d && (DAUER_DISZIPLINEN as readonly string[]).includes(d);
}

/**
 * Vorgabe ohne Schalter: "neu" (Chris 30.11.: 3 bis 5 Minuten, Ziel 4). Die PP-/E1-Anker lesen dazu die gemessenen Wert-Faktoren
 * (`dauerWertFaktor`, data/generated/dauer-wert-faktor.json, Skript scripts/miss-dauer-wert-faktor.mjs).
 */
export const DAUER_REGEL_VORGABE: DauerRegel = "neu";

function leseSchalter(wert: string | undefined): DauerSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  return "neu";
}

export function dauerSchalter(): DauerSchalter {
  return leseSchalter(process.env.NEXT_PUBLIC_OLY_DAUER_REGEL) ?? leseSchalter(process.env.OLY_DAUER_REGEL) ?? DAUER_REGEL_VORGABE;
}

type RegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & { dauerRegel?: DauerStempel | null }) | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

const saisonIdVon = (g: RegelQuelle): string | null => g?.seasonState?.seasonId ?? g?.season?.id ?? null;

function gueltigerStempel(g: RegelQuelle): DauerStempel | null {
  const s = g?.seasonState?.dauerRegel;
  const id = saisonIdVon(g);
  if (!s || !id || s.seasonId !== id || (s.regel !== "alt" && s.regel !== "neu")) return null;
  return s;
}

/** Stempel nach dem Laden: ein gueltiger bleibt; neue Saison (nichts gewertet) -> Regel des Schalters; begonnene Saison ohne Stempel -> "alt". */
export function dauerStempelNachLaden(g: RegelQuelle, schalter: DauerSchalter = dauerSchalter()): DauerStempel | null {
  const seasonId = saisonIdVon(g);
  if (!seasonId) return null;
  const vorhanden = gueltigerStempel(g);
  if (vorhanden) return vorhanden;
  const gebucht = (g?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  return { seasonId, regel: gebucht || schalter !== "neu" ? "alt" : "neu" };
}

type Stempelbar = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

/** LADE-MIGRATION und Buchung: rein, idempotent, nur Battle-Spielstaende. */
export function stempleDauerRegel<T extends Stempelbar>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = dauerStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { dauerRegel?: DauerStempel | null }).dauerRegel;
  if (alt && alt.seasonId === neu.seasonId && alt.regel === neu.regel) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, dauerRegel: neu } };
}

/** Die Regel der laufenden Saison -- die einzige Abfrage fuer Umschlag, Eingabe-Hash, Anker und Anzeige. Notbremse: immer "alt". */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function dauerRegelFuer(gameState: RegelQuelle, _matchdayId?: string | null): DauerRegel {
  const schalter = dauerSchalter();
  if (schalter === "aus-sofort") return "alt";
  const gueltig = gueltigerStempel(gameState);
  if (gueltig) return gueltig.regel;
  if (gameState?.scenarioMeta?.gameMode !== "battle") return schalter === "neu" ? "neu" : "alt";
  return dauerStempelNachLaden(gameState, schalter)?.regel ?? (schalter === "neu" ? "neu" : "alt");
}

/** Bloecke (und ggf. Durchgaenge je Block) einer Disziplin nach der Regel; `null` bei "alt" oder fremder Disziplin. */
export function dauerBloeckeFuer(regel: DauerRegel, d: string): readonly number[] | null {
  if (regel !== "neu" || !istDauerDisziplin(d)) return null;
  return DAUER_BLOECKE[d];
}

/**
 * Wirkt die Dauer-Regel an diesem Spieltag fuer diese Disziplin? Regel "neu" UND (bei Showcase/Speed-Schach) nicht der aeltere Stempel
 * `buehneInhalt` auf "alt" (ein Block gewinnt, wie im Motor).
 */
export function dauerWirksam(gameState: Parameters<typeof dauerRegelFuer>[0] & Parameters<typeof buehneInhaltFuer>[0], d: string | null | undefined, matchdayId?: string | null): boolean {
  if (!istDauerDisziplin(d)) return false;
  if (dauerRegelFuer(gameState, matchdayId) !== "neu") return false;
  return !(istBuehneInhaltDisziplin(d) && buehneInhaltFuer(gameState, d, matchdayId) === "alt");
}

/** Gemessene Verhaeltnisse (Regel "neu" gegen "alt") der Roh-Werte je Disziplin und k: p50, p99,5 (Anker der PP-Kurve) und Marge (E1). */
export type DauerWertFaktor = {
  p50: number;
  p995: number;
  marge: number;
  /** Quantile p1..p99,5 der Roh-Werte unter der alten (`qAlt`) und der neuen Blockzahl (`qNeu`): Grundlage der Quantil-Abbildung. */
  qAlt?: readonly number[];
  qNeu?: readonly number[];
};
const FAKTOREN = (dauerWertFaktorJson as { faktoren: Record<string, Record<string, DauerWertFaktor>> }).faktoren;

/** Die Faktoren, mit denen die Anker der alten Blockzahl auf die Blockzahl nach k skaliert werden; `null` = nichts zu skalieren. */
export function dauerWertFaktor(d: string, k: number | null | undefined): DauerWertFaktor | null {
  if (!istDauerDisziplin(d)) return null;
  const kk = Math.max(2, Math.min(6, Math.round(k ?? 6) || 6));
  return FAKTOREN[d]?.[String(kk)] ?? null;
}

/** Wirksamer Faktor eines Spieltags (`null` bei Regel "alt"). E1-Margen skalieren nur dort, wo die Marge in Punkten steht (Showcase, Eiskunstlauf). */
export function dauerWertFaktorFuer(
  gameState: Parameters<typeof dauerWirksam>[0],
  d: string | null | undefined,
  k: number | null | undefined,
  matchdayId?: string | null,
): DauerWertFaktor | null {
  if (!d || !dauerWirksam(gameState, d, matchdayId)) return null;
  const f = dauerWertFaktor(d, k);
  if (!f) return null;
  return d === "showcase" || d === "eiskunstlauf" ? f : { ...f, marge: 1 };
}

/** Stueckweise lineare Abbildung `von` -> `nach` (beide aufsteigend); ausserhalb linear mit der Steigung des Randstuecks, nie unter 0. */
function abbilden(wert: number, von: readonly number[], nach: readonly number[]): number {
  const xs: number[] = [];
  const ys: number[] = [];
  von.forEach((x, i) => {
    if (xs.length === 0 || x > xs[xs.length - 1]!) {
      xs.push(x);
      ys.push(nach[i]!);
    }
  });
  if (xs.length < 2) return wert;
  const steigung = (a: number, b: number) => (ys[b]! - ys[a]!) / (xs[b]! - xs[a]!);
  let i = xs.findIndex((x) => wert <= x);
  if (i === -1) i = xs.length - 1;
  else if (i === 0) i = 1;
  const a = i - 1;
  const y = ys[a]! + steigung(a, i) * (wert - xs[a]!);
  return Math.max(0, y);
}

/** Ein Roh-Wert der neuen Blockzahl als Wert der Skala, auf der die PP-Referenz und die C2-Anker gezogen sind (gleiche Lage in der Verteilung). */
export function dauerWertAufAlt(f: DauerWertFaktor, wert: number): number {
  return f.qAlt && f.qNeu ? abbilden(wert, f.qNeu, f.qAlt) : wert / f.p50;
}

/** Umkehrung (fuer die HUD-Quantile der Referenz): ein Wert der alten Skala als Wert der neuen Blockzahl. */
export function dauerWertAufNeu(f: DauerWertFaktor, wertAlt: number): number {
  return f.qAlt && f.qNeu ? abbilden(wertAlt, f.qAlt, f.qNeu) : wertAlt * f.p50;
}
