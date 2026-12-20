/**
 * REGEL DREI_PUNKTE (13.12.): Ein SIEG in einer Disziplin mit 5 oder 6 Einsatzplaetzen (Slots) bringt 3 Punkte statt 2.
 *
 * Chris, 13.12.: "Spieltage mit 5 oder 6 Spielern [koennen] 3 Punkte bringen ... das koennte dann auch markiert werden, 5+6 in
 * Gruen, dass man direkt sieht, was die Diszis sind, die ordentlich Punkte bringen -- das bringt noch mal bisschen Pepp rein.
 * Im Saisonstand muesste ausgewiesen werden: Anzahl 3P-2P-Unentschieden-Niederlagen, bzw. in der ganzen App, wo wir das zeigen."
 *
 * Was sich aendert: NUR der Sieg (bisher 2) in einer Disziplin, deren Auftritt 5 oder 6 Slots hat (`legacyScorePlayerCount`
 * der Engine, dieselbe Zahl wie die Spalte "Slots" der Kaderstaerke). Remis bleibt 1, Niederlage 0, Disziplinen mit 2 bis 4 Slots
 * bleiben bei 2. Gilt fuer Duelle (Arena, PPS-Duell) und fuer Platz 1 im Vierer-Pod (Platz 2 = 1, Platz 3/4 = 0 bleiben).
 *
 * Gesetzt wird die Zahl an EINER Stelle: `siegPunkteFuer` (Engine bucht, Anzeigen lesen dieselbe Funktion; gezeigt = gebucht).
 * Laufende Spielstaende bekommen die Regel erst ab dem naechsten Saisonwechsel (`neuErstAbSaisonwechsel`); gebuchte Spieltage
 * behalten ihre Punkte. Nur Battle-Modus (nur dort gibt es 2/1/0-Duelle).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.dreiPunkte`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_DREI_PUNKTE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istStaffelGrossGroesse } from "@/lib/standings/punkte-format";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DreiPunkte = "alt" | "neu";

export type DreiPunkteWechsel = RegelWechsel<DreiPunkte>;

export type DreiPunkteStempel = RegelStempel<DreiPunkte>;

export const DREI_PUNKTE_VORGABE: DreiPunkte = "neu";

const kern = definiereRegelStempel<DreiPunkte>({
  feld: "dreiPunkte",
  envName: "OLY_DREI_PUNKTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DREI_PUNKTE_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Siegpunkte der alten Regel (und aller Disziplinen mit 2 bis 4 Slots). */
export const SIEG_PUNKTE_NORMAL = 2;
/** Siegpunkte in einer Disziplin mit 5 oder 6 Slots (Regel "neu"). */
export const SIEG_PUNKTE_GROSS = 3;
/** Ab so vielen Slots zaehlt eine Disziplin als "gross" (5 und 6; mehr als 6 gibt es nicht). */
export const GROSSE_DISZIPLIN_AB_SLOTS = 5;

/** Kurztext der Siegregel fuer Legenden und Hover, aus den Konstanten: "Sieg 2 (3 bei 5er/6er)". Reine Anzeige, keine Buchung. */
export function siegRegelKurz(): string {
  return `Sieg ${SIEG_PUNKTE_NORMAL} (${SIEG_PUNKTE_GROSS} bei 5er/6er)`;
}

/** Ist ein Auftritt mit dieser Slot-Zahl eine "grosse" Disziplin (5 oder 6 Slots)? Unabhaengig von der Regel (fuer die gruene Markierung). */
export function istGrosseDisziplin(slots: number | null | undefined): boolean {
  return typeof slots === "number" && Number.isFinite(slots) && slots >= GROSSE_DISZIPLIN_AB_SLOTS;
}

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const dreiPunkteSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function dreiPunkteStempelNachLaden(gameState: RegelStempelQuelle, schalter: DreiPunkte = dreiPunkteSchalter()): DreiPunkteStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.dreiPunkte`. Rein und idempotent. */
export function stempleDreiPunkte<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function dreiPunkteFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): DreiPunkte {
  return kern.fuer(gameState, matchdayId);
}

/** Gilt in diesem Spieltag die Drei-Punkte-Regel? */
export function dreiPunkteAktiv(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return dreiPunkteFuer(gameState, matchdayId) === "neu";
}

/**
 * DIE EINE ZAHL: Punkte fuer einen Sieg in einer Disziplin mit `slots` Einsatzplaetzen an diesem Spieltag.
 * 3 bei aktiver Regel und 5 oder 6 Slots, sonst 2. Engine (Buchung), Anzeige und Tabellenhoechstwerte lesen nur diese Funktion.
 */
export function siegPunkteFuer(gameState: RegelStempelQuelle, matchdayId: string | null | undefined, slots: number | null | undefined): number {
  return istGrosseDisziplin(slots) && dreiPunkteAktiv(gameState, matchdayId) ? SIEG_PUNKTE_GROSS : SIEG_PUNKTE_NORMAL;
}

/**
 * Hebt eine gebuchte 2 (Sieg bzw. Platz 1) auf den Siegwert dieser Disziplin; Remis (1) und Niederlage (0) bleiben.
 *
 * AUSNAHME STAFFEL MIT LEITER (18.12., Anschluss A der Grossen Staffel, B12-Fundstelle 2): in einem Pod mit 16 Teams (`podGroesse`) sind die
 * Punkte Chris' Leiter (4,5 / 4 / ... / 0,5); eine 2 dort (Platz 9 und 10) ist KEIN Sieg und wird nie auf 3 gehoben.
 */
export function teamPunkteMitDreiPunkte(
  gameState: RegelStempelQuelle,
  matchdayId: string | null | undefined,
  slots: number | null | undefined,
  teamPunkte: number | null,
  podGroesse?: number | null,
): number | null {
  if (podGroesse != null && istStaffelGrossGroesse(podGroesse)) return teamPunkte;
  if (teamPunkte === null || teamPunkte !== SIEG_PUNKTE_NORMAL) return teamPunkte;
  return siegPunkteFuer(gameState, matchdayId, slots);
}
