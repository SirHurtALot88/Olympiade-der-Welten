/**
 * REGEL REPUTATION_REGEL (19.12., Scheibe R1a, Doku `docs/regeln/reputation.md`, Konzept `gesamtkonzept.md` Abschnitt 6 und 18).
 *
 * Chris 18.12.: Verhandlungen und Transfers werden ein grosser Teil der Olympiade. Ein Spieler wechselt nicht nur fuer Geld: das Team braucht
 * einen RUF (je Team abgeleitet, nicht gespeichert, nicht die Ruhm-Waehrung) und der Spieler einen ANSPRUCH (aus Marktwert und Ehrgeiz); ein guter
 * Team-Fit senkt den Anspruch. R1a ist NUR ANZEIGE: Zusagen, Kaeufe, Verkaeufe, KI und Wertung lesen nichts davon. „neu“ heisst hier nur
 * „Ruf und Anspruch werden gezeigt“. Sichtbar zusaetzlich nur, wenn der Oberschalter `verhandlungNeuFuer` wahr ist (Unterstempel-Regel aus V0);
 * der Standard ist damit „alt“ (nichts zu sehen), bis Chris den Oberschalter auf dem Server auf „neu“ stellt.
 * Wirkung auf Zusagen (R1b) bekommt spaeter einen eigenen Wert dieses Stempels.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.reputationRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_REPUTATION` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard; sichtbar nur mit `OLY_VERHANDLUNG=neu`)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel (nichts gezeigt)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ReputationRegel = "alt" | "neu";

export type ReputationRegelWechsel = RegelWechsel<ReputationRegel>;

export type ReputationRegelStempel = RegelStempel<ReputationRegel>;

export const REPUTATION_REGEL_VORGABE: ReputationRegel = "neu";

const kern = definiereRegelStempel<ReputationRegel>({
  feld: "reputationRegel",
  envName: "OLY_REPUTATION",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: REPUTATION_REGEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const reputationRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function reputationRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: ReputationRegel = reputationRegelSchalter()): ReputationRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.reputationRegel`. Rein und idempotent. */
export function stempleReputationRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function reputationRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ReputationRegel {
  return kern.fuer(gameState, matchdayId);
}

/**
 * Zeigt die Oberflaeche heute Ruf und Anspruch? Beide Bedingungen: Oberschalter des Transfer-Neubaus UND dieser Stempel.
 * EINE Frage fuer Teamseite, Spielerprofil und Transfermarkt (gezeigt = gebucht).
 */
export function reputationAnzeigeAktiv(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return verhandlungNeuFuer(gameState, matchdayId) && reputationRegelFuer(gameState, matchdayId) === "neu";
}
