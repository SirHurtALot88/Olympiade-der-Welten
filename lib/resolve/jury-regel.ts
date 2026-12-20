/**
 * REGEL JURY_REGEL (15.12.): Jury mit fuenf Juroren, beste und schlechteste Note fallen weg (Baustein B2, Scheibe A6 des
 * Bauplans `docs/design/bauplan-disziplinen-15-12.md`).
 *
 * ANLASS (Chris, 15.12.): „Fuenf Juroren statt drei. Von den fuenf Noten fallen die beste und die schlechteste weg, es zaehlen
 * die drei mittleren.“ Gilt fuer Eiskunstlauf und Showcase. Die Rechnung steht in `lib/resolve/jury-wertung.ts`; dieses Modul
 * ist nur der Stempel: welche Jury ein Spieltag hat.
 *
 * STANDARD AUS: Ohne Schalter bleibt es bei „alt“ (drei Juroren, jede Note zaehlt). Freischalten mit `OLY_JURY=an`, wenn
 * Eiskunstlauf bzw. Showcase angeschlossen und abgenommen sind.
 * ANSCHLUSS SHOWCASE (S4, 20.12.): die Doppelbuehne liest die Regel ueber `showcaseJuryAktivFuer` (lib/resolve/showcase-regel.ts;
 * Doppelbuehne UND `juryRegel` "neu") und den Umschlag `formatByDisciplineId.juryRegel`; unter „alt“ gibt es im Showcase keine
 * Jury-Schlusswertung (Ende wie nach S3: Publikum-Gunst). Eiskunstlauf ist noch nicht angeschlossen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.juryRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel ab Saison 1, laufender Spielstand erst ab dem naechsten Saisonwechsel.
 *
 * SCHALTER `OLY_JURY` (nur Server, kein Browser-Wert noetig, solange nur der Host rechnet):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   alte Jury (Standard)
 *   "neu" | "an"                                     Jury mit fuenf Juroren und Streichwerten
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { JURY_PARAMETER_ALT, JURY_PARAMETER_NEU, type JuryParameter } from "@/lib/resolve/jury-wertung";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type JuryRegel = "alt" | "neu";

export type JuryRegelWechsel = RegelWechsel<JuryRegel>;

export type JuryRegelStempel = RegelStempel<JuryRegel>;

/** Standard aus (15.12.): bis zur Abnahme bleibt alles wie heute. */
export const JURY_REGEL_VORGABE: JuryRegel = "alt";

const kern = definiereRegelStempel<JuryRegel>({
  feld: "juryRegel",
  envName: "OLY_JURY",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: JURY_REGEL_VORGABE,
  // Laufender Spielstand: erst ab dem naechsten Saisonwechsel (Regel-Stempel-Muster, CLAUDE.md).
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const juryRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function juryRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: JuryRegel = juryRegelSchalter()): JuryRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.juryRegel`. Rein und idempotent. */
export function stempleJuryRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function juryRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): JuryRegel {
  return kern.fuer(gameState, matchdayId);
}

/** Die Jury-Parameter eines Spieltags (Anzahl Juroren, Streichen): EINE Stelle, die ein Motor spaeter liest. */
export function juryParameterFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): JuryParameter {
  return kern.fuer(gameState, matchdayId) === "neu" ? JURY_PARAMETER_NEU : JURY_PARAMETER_ALT;
}
