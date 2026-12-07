/**
 * REGEL PUNKTE NACH GROESSE DER DISZIPLIN (07.12., docs/design/punkte-grossdisziplinen-07-12.md).
 *
 * ANLASS, Chris am 07.12.: „dass wir diszis mit 2-4 spielern als sieg 2 punkte geben, bei 5-6 spieler geben sie 3 punkte fuer den
 * sieger, unentschieden bleibt bei 1 und 4er battles waeren dann 3-2-1-0 — weil momentan ist es gar nicht mehr wie frueher dass
 * "grosse" disziplinen mehr bringen wenn man da ein starkes team rein sendet … aber 2-3-4-5-6 punkte zu geben finde ich auch wieder zu
 * krass“. Entscheidung danach: „zu punkten -> variante a und ok 1,5 punkte fuer ein unentschieden ist dann auch genehmigt“.
 *
 * DIE REGEL (Variante A):
 *   Disziplin mit 2–4 Startern je Team   Duell Sieg 2 / Remis 1 / Niederlage 0   Vierergruppe 2-1-0-0 (wie bisher)
 *   Disziplin mit 5–6 Startern je Team   Duell Sieg 3 / Remis 1,5 / Niederlage 0  Vierergruppe 3-2-1-0
 * „Starter“ = Slots je Team der Disziplin an diesem Spieltag, aus dem Saison-Spielplan (`getSeasonDisciplineSchedule`,
 * `discipline1/2.playerCount`) -- dieselbe Zahl, mit der Einsatzliste, Spielplan und Wertung rechnen. Wer gewinnt, aendert sich nie;
 * die Regel setzt nur die Punktzahl, die der Sieger (bzw. der Platz in der Vierergruppe) in die Tabelle bucht.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.punkteRegel`); eine gebuchte
 * Zeile traegt `punkteStufe: "gross"`, wenn sie nach der grossen Tafel gebucht ist. Gebuchte Spieltage behalten ihre Punkte.
 * Neues Spiel: ab Saison 1. Laufender Spielstand: ERST AB DEM NAECHSTEN SAISONWECHSEL (nie mitten in einer Saison die Tabelle
 * umrechnen, `neuErstAbSaisonwechsel`).
 *
 * SCHALTER `OLY_PUNKTE_REGEL` (nur Server, compose + `deploy/hetzner/.env`):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard), fuer neue Spiele ab Saison 1, sonst ab dem naechsten Saisonwechsel
 *   "alt" | "aus" | "0" | "false"     Rueckweg: ab dem NAECHSTEN SAISONWECHSEL wieder 2/1/0 und 2-1-0-0 (die laufende Saison bleibt)
 *   "alt-sofort" | "aus-sofort"       NOTBREMSE: ab dem naechsten gewerteten Spieltag 2/1/0; gebuchte Spieltage behalten ihre Punkte
 * Jeder Rechenweg fragt `punkteRegelFuer(gameState, matchdayId)` bzw. `punkteTafelFuer(...)`, nie die Variable.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { PUNKTE_TAFEL_GROSS, PUNKTE_TAFEL_KLEIN, istGrossdisziplin, type PunkteTafel } from "@/lib/standings/punkte-tafel";

// Die reinen Tafeln und Lesehilfen stehen in lib/standings/punkte-tafel.ts (Anzeige-Module importieren nichts aus lib/resolve).
export {
  GROSS_AB_STARTERN,
  PUNKTE_TAFEL_GROSS,
  PUNKTE_TAFEL_KLEIN,
  ausgangDerZeile,
  grundPunkteDerZeile,
  istGrossdisziplin,
  maxPunkteDerTafel,
  punkteNachTafel,
  punkteText,
  tafelDerZeile,
  type Ausgang,
  type PunkteTafel,
} from "@/lib/standings/punkte-tafel";

export type PunkteRegel = "alt" | "neu";

export type PunkteRegelWechsel = RegelWechsel<PunkteRegel>;

export type PunkteRegelStempel = RegelStempel<PunkteRegel>;

export const PUNKTE_REGEL_VORGABE: PunkteRegel = "neu";

const NOTBREMSE_WOERTER = ["alt-sofort", "aus-sofort", "alt_sofort", "aus_sofort", "notbremse"] as const;

const kern = definiereRegelStempel<PunkteRegel>({
  feld: "punkteRegel",
  envName: "OLY_PUNKTE_REGEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: PUNKTE_REGEL_VORGABE,
  zusatzAltWoerter: NOTBREMSE_WOERTER,
  // Ein laufender Spielstand wechselt nie mitten in der Saison auf die neue Tafel.
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const punkteRegelSchalter = kern.schalter;

/** NOTBREMSE `OLY_PUNKTE_REGEL=alt-sofort`: neben dem Kern die einzige Stelle, die den Prozess fragt (wirkt ab dem naechsten Buchen). */
export function punkteRegelNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_PUNKTE_REGEL"] ?? process.env["OLY_PUNKTE_REGEL"] ?? "").trim().toLowerCase();
  return (NOTBREMSE_WOERTER as readonly string[]).includes(roh);
}

function gueltigerStempel(gs: RegelStempelQuelle): PunkteRegelStempel | null {
  const stempel = gs?.seasonState?.["punkteRegel"] as PunkteRegelStempel | null | undefined;
  const seasonId = gs?.seasonState?.seasonId ?? gs?.season?.id ?? null;
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || !Array.isArray(stempel.wechsel) || stempel.wechsel.length === 0) return null;
  return stempel;
}

/**
 * Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Anders als der Kern wirkt der Rueckweg "alt" erst am Saisonwechsel:
 * ist in der laufenden Saison schon ein Spieltag gebucht, bleibt ein vorhandener Stempel stehen. Nur die Notbremse ("alt-sofort")
 * haengt einen Wechsel ab dem naechsten offenen Spieltag an.
 */
export function punkteRegelStempelNachLaden(
  gameState: RegelStempelQuelle,
  schalter: PunkteRegel = punkteRegelSchalter(),
  notbremse: boolean = punkteRegelNotbremse(),
): PunkteRegelStempel | null {
  const vorhanden = gueltigerStempel(gameState);
  if (vorhanden && schalter === "alt" && !notbremse) {
    const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
    const gebucht = (gameState?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
    if (gebucht) return vorhanden;
  }
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.punkteRegel`. Rein und idempotent. */
export function stemplePunkteRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = punkteRegelStempelNachLaden(gameState as RegelStempelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>)["punkteRegel"];
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, punkteRegel: neu } };
}

/** Die Regel eines Spieltags (EINE Quelle fuer Buchung, Tabelle, Spielplan, Einsatzliste und Arena). */
export function punkteRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): PunkteRegel {
  return kern.fuer(gameState, matchdayId);
}

/* ------------------------------------------------------------------------------------------------ Punkte-Tafel */

/** Die Tafel fuer eine Regel und eine Disziplingroesse (rein, ohne Spielstand). */
export function punkteTafelNachRegel(regel: PunkteRegel, starter: number | null | undefined): PunkteTafel {
  return regel === "neu" && istGrossdisziplin(starter) ? PUNKTE_TAFEL_GROSS : PUNKTE_TAFEL_KLEIN;
}

/**
 * Die Tafel eines Spieltags und einer Disziplingroesse (liest den Stempel). Nur Battle-Spielstaende kennen Duellpunkte; ein
 * Manager-Spielstand bekommt immer die kleine Tafel.
 */
export function punkteTafelFuer(
  gameState: (RegelStempelQuelle & { scenarioMeta?: { gameMode?: string | null } | null }) | null | undefined,
  matchdayId: string | null | undefined,
  starter: number | null | undefined,
): PunkteTafel {
  if (gameState?.scenarioMeta && gameState.scenarioMeta.gameMode !== "battle") return PUNKTE_TAFEL_KLEIN;
  return punkteTafelNachRegel(punkteRegelFuer(gameState, matchdayId), starter);
}

