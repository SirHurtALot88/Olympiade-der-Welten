/**
 * REGEL VORSTAND_EIN_ZIEL (24.12., Regeltext `docs/regeln/verhandlungstisch.md`, Rechnung `lib/finance/vereinbartes-ziel.ts`).
 *
 * Anlass, Chris 24.12., wörtlich: „wenn ich ein neues ziel verhandel gilt natürlich das neue nicht das alte bisschen logisch denken bitte,
 * gibt ja nicht 2 ziele“. Ein ausgehandeltes Saisonziel (leichter oder höher) ERSETZT das Rang-Ziel des Vorstands: Zielrang, Geld, Vertrauen
 * und Anzeige rechnen gegen das neue; die Zusatzwette entfällt. Gilt für Mensch und KI.
 *
 * Gezeigt = gebucht: der Stempel (`seasonState.vorstandEinZiel`) entscheidet nur, ob eine NEUE Vereinbarung ersetzt. Jede Vereinbarung trägt
 * das selbst (`zielTief.ersetzt`, Zusage `zielhoch.ersetzt`): schon Unterschriebenes rechnet unverändert weiter. Deshalb gilt die Regel auch
 * in laufenden Spielen ab der nächsten Vereinbarung, ohne Saisonwechsel.
 *
 * SCHALTER `OLY_VORSTAND_EIN_ZIEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem nächsten gewerteten Spieltag kommt ein ausgehandeltes Ziel wieder nur dazu
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VorstandEinZiel = "alt" | "neu";

export type VorstandEinZielWechsel = RegelWechsel<VorstandEinZiel>;

export type VorstandEinZielStempel = RegelStempel<VorstandEinZiel>;

export const VORSTAND_EIN_ZIEL_VORGABE: VorstandEinZiel = "neu";

const kern = definiereRegelStempel<VorstandEinZiel>({
  feld: "vorstandEinZiel",
  envName: "OLY_VORSTAND_EIN_ZIEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VORSTAND_EIN_ZIEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vorstandEinZielSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function vorstandEinZielStempelNachLaden(gameState: RegelStempelQuelle, schalter: VorstandEinZiel = vorstandEinZielSchalter()): VorstandEinZielStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vorstandEinZiel`. Rein und idempotent. */
export function stempleVorstandEinZiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle). */
export function vorstandEinZielFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VorstandEinZiel {
  return kern.fuer(gameState, matchdayId);
}

/** Ersetzt eine jetzt unterschriebene Vereinbarung das Saisonziel? */
export function vorstandEinZielAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return vorstandEinZielFuer(gameState, matchdayId) === "neu";
}
