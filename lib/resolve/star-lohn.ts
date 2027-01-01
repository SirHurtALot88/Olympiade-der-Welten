/**
 * REGEL STAR_LOHN (01.01., Doku `docs/regeln/star-lohn.md`). Chris: „genau weil sonst wäre die einzige taktik einfach junge spieler kaufen und
 * entwicklen und man gewinnt irgendwann von selbst“. Wer zum Star wird, soll auch wie ein Star verdienen wollen.
 *
 * Neues Spiel ab Saison 1, laufendes Spiel ab dem naechsten Saisonwechsel. Rueckweg `OLY_STAR_LOHN=alt`.
 * Rechenwege fragen nur `starLohnAktivFuer` (ohne Stempel der Saison immer aus).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StarLohn = "alt" | "neu";

export type StarLohnWechsel = RegelWechsel<StarLohn>;

export type StarLohnStempel = RegelStempel<StarLohn>;

export const STAR_LOHN_VORGABE: StarLohn = "neu";

const kern = definiereRegelStempel<StarLohn>({
  feld: "starLohn",
  envName: "OLY_STAR_LOHN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: STAR_LOHN_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const starLohnSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function starLohnStempelNachLaden(gameState: RegelStempelQuelle, schalter: StarLohn = starLohnSchalter()): StarLohnStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.starLohn`. Rein und idempotent. */
export function stempleStarLohn<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function starLohnFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): StarLohn {
  return kern.fuer(gameState, matchdayId);
}

/** Gilt die Regel? Nur mit Stempel der laufenden Saison. */
export function starLohnAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  const stempel = gameState?.seasonState?.starLohn as StarLohnStempel | null | undefined;
  const saison = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  return Boolean(stempel) && stempel!.seasonId === saison && starLohnFuer(gameState, matchdayId) === "neu";
}
