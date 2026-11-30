/**
 * DAUER NACH KADERGROESSE (30.11., docs/design/dauer-nach-kadergroesse-30-11.md).
 *
 * Chris 30.11.: jede Disziplin dauert unabhaengig von der Kadergroesse k = 2..6 mindestens 3 Minuten, gut 3-5, hoechstens 5 (Ziel um 4),
 * bei natuerlicher Abspielgeschwindigkeit -- also mehr INHALT statt Zeitlupe. Die Dauer waechst fast linear mit k (je Spieler ein Block);
 * ein kleines k bekommt deshalb mehr Bloecke (Runden, Partien, Gefechte, Programme). Tabelle im Motor: `DAUER_BLOECKE`
 * (public/mockups/battle-mode.engine.js), hier gespiegelt; ein Waechter-Test vergleicht beide.
 *
 * ZWEI REGELN: "neu" Bloecke nach k, "alt" Stand vor dem 30.11. (bit-gleich, Fingerabdruck `DAUER-ALT`).
 * EIN STEMPEL im Spielstand (`seasonState.dauerRegel`, `{ seasonId, regel }`), gesetzt beim Anlegen eines Spiels und beim Saisonwechsel
 * (`stempleDauerRegel`). Neues Spiel ab Saison 1, laufender Spielstand ab dem NAECHSTEN Saisonwechsel, gebuchte Spieltage behalten ihre
 * Regel. Host, Chromium-Runner und Node-Motor lesen `dauerRegelFuer()` und reichen sie im Kader-Umschlag als `formatByDisciplineId.dauer`.
 *
 * SCHALTER (nur Server; im Browser `NEXT_PUBLIC_OLY_DAUER_REGEL`):
 *   OLY_DAUER_REGEL "neu" | "an"                   neue Saisons mit Bloecken nach k
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"  neue Saisons wie vor dem 30.11. (Vorgabe, siehe DAUER_REGEL_VORGABE)
 *   "aus-sofort"                                   Notbremse: jeder Rechenweg rechnet sofort "alt"
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type DauerRegel = "alt" | "neu";
export type DauerSchalter = DauerRegel | "aus-sofort";
export type DauerStempel = { seasonId: string; regel: DauerRegel };

/** Die Disziplinen, die ihre Blockzahl nach k richten (Spiegel von `DAUER_BLOECKE` im Motor). */
export const DAUER_DISZIPLINEN = ["showcase", "speed-schach", "eiskunstlauf", "fechten", "tennis"] as const;
export type DauerDisziplin = (typeof DAUER_DISZIPLINEN)[number];

/** Je k=2..6: [Bloecke] bzw. [Bloecke, Durchgaenge je Block]. */
export const DAUER_BLOECKE: Readonly<Record<DauerDisziplin, Readonly<Record<number, readonly number[]>>>> = {
  showcase: { 2: [11], 3: [7], 4: [6], 5: [5], 6: [4] },
  "speed-schach": { 2: [10], 3: [7], 4: [5], 5: [4], 6: [3] },
  eiskunstlauf: { 2: [9], 3: [6], 4: [4], 5: [3], 6: [3] },
  fechten: { 2: [8], 3: [5], 4: [4], 5: [3], 6: [2] },
  tennis: { 2: [3], 3: [2], 4: [2, 8], 5: [2, 7], 6: [3, 4] },
};

export function istDauerDisziplin(d: string | null | undefined): d is DauerDisziplin {
  return !!d && (DAUER_DISZIPLINEN as readonly string[]).includes(d);
}

/**
 * Vorgabe ohne Schalter. "alt", solange die PP-/E1-Anker der Blockzahlen nach k nicht neu abgeleitet sind (Doku Abschnitt 6): bei "neu"
 * stuenden die Roh-Summen eines Spiels auf einer anderen Skala als die Referenz.
 */
export const DAUER_REGEL_VORGABE: DauerRegel = "alt";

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

/** Bloecke (und ggf. Durchgaenge je Block) einer Disziplin bei Kadergroesse k nach der Regel; `null` bei "alt" oder fremder Disziplin. */
export function dauerBloeckeFuer(regel: DauerRegel, d: string, k: number): readonly number[] | null {
  if (regel !== "neu" || !istDauerDisziplin(d)) return null;
  return DAUER_BLOECKE[d][Math.max(2, Math.min(6, Math.round(k) || 6))] ?? null;
}
