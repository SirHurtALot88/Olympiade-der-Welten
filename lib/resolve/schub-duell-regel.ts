/**
 * REGEL SCHUB_DUELL_REGEL (18.12.): Schub- und Zug-Duell als Schalter (Baustein B9, Scheibe A8 des Bauplans
 * `docs/design/bauplan-disziplinen-15-12.md`).
 *
 * ANLASS (Chris, 15.12.): Tauziehen (Gewichtheben A), Wagen schieben (Battlefield C, „Overwatch-Fracht“), Schub in der
 * Football-Linie, Ausboxen und die Mauer-Raeuberleiter (Takeshi) sollen EINE Rechnung teilen: ein Balken, wer wen verdraengt,
 * begrenzte Griffe, jede weitere Figur schiebt weniger, Gleichstand heisst Stillstand. Die Rechnung steht in
 * `lib/resolve/schub-duell.ts`; dieses Modul ist nur der Stempel: ob ein Spieltag das Schub-Duell nutzt.
 *
 * STANDARD AUS: Ohne Schalter bleibt es bei „alt“. Kein Arena-Motor liest den Stempel in dieser Scheibe, die Wertung und der
 * Fingerabdruck bewegen sich nicht. Freischalten spaeter mit `OLY_SCHUB_DUELL=an`, wenn Gewichtheben A, Battlefield C
 * bzw. Football B angeschlossen und abgenommen sind.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.schubDuellRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel ab Saison 1, laufender Spielstand erst ab dem naechsten Saisonwechsel.
 *
 * SCHALTER `OLY_SCHUB_DUELL` (nur Server, solange nur der Host rechnet):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   kein Schub-Duell (Standard)
 *   "neu" | "an"                                     Schub-Duell aktiv
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SchubDuellRegel = "alt" | "neu";

export type SchubDuellRegelWechsel = RegelWechsel<SchubDuellRegel>;

export type SchubDuellRegelStempel = RegelStempel<SchubDuellRegel>;

/** Standard aus (18.12.): bis zur Abnahme bleibt alles wie heute. */
export const SCHUB_DUELL_REGEL_VORGABE: SchubDuellRegel = "alt";

const kern = definiereRegelStempel<SchubDuellRegel>({
  feld: "schubDuellRegel",
  envName: "OLY_SCHUB_DUELL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCHUB_DUELL_REGEL_VORGABE,
  // Laufender Spielstand: erst ab dem naechsten Saisonwechsel (Regel-Stempel-Muster, CLAUDE.md).
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const schubDuellRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function schubDuellRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: SchubDuellRegel = schubDuellRegelSchalter()): SchubDuellRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.schubDuellRegel`. Rein und idempotent. */
export function stempleSchubDuellRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function schubDuellRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SchubDuellRegel {
  return kern.fuer(gameState, matchdayId);
}

/** Ob ein Spieltag das Schub-Duell nutzt: EINE Stelle, die ein Motor spaeter liest. */
export function schubDuellAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return kern.fuer(gameState, matchdayId) === "neu";
}
