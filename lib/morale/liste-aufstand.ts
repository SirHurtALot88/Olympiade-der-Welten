/**
 * AUFSTAND GEGEN DIE TRANSFERLISTE (Chris, 31.12., Teil "liste-aufstand", Doku docs/regeln/transferliste.md).
 * Wer gekraenkt ist, Einfluss hat und laut ist, geht auf die Barrikaden; Treue bitten um ein Gespraech. Diese Datei ist
 * die reine Rechnung (wer, welche Freunde) fuer Fenster, Brief (S93), KI, Zwei-Ja und Presse: eine Stelle, gezeigt = gebucht.
 * Alle Zahlen sind Vorschlaege und ungemessen.
 */
import { beziehungFuer, spielerBeziehungenVon, stufeFuerWert } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { charakterVon } from "@/lib/morale/beschwerde-vergleich";
import type { ListenReaktionArt } from "@/lib/morale/listen-stimmung";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const LISTE_AUFSTAND_TEIL = "liste-aufstand";
export const AUFSTAND_NR = "S93";

export const LISTE_AUFSTAND = {
  /** So laut (hoeherer Wert aus Rampenlicht und Aggressivitaet) muss er sein, um zu rebellieren. */
  laut: 55,
  freundAb: 30,
  maxFreunde: 3,
  /** Ab so vielen Freunden hat auch eine Stammkraft Einfluss. */
  freundeFuerEinfluss: 2,
  /** Wer nach dem Aussitzen waehlerisch ist, sieht jeden neuen Klub um so viel Ansehen-Rang (0..1) kleiner. */
  waehlerisch: 0.15,
} as const;

export const aufstandAktiv = (gameState: GameState, matchdayId?: string | null) => menschenTeilAktiv(gameState, LISTE_AUFSTAND_TEIL, matchdayId);

export type AufstandTyp = "rebell" | "bittet";
export type AufstandFreund = { id: string; name: string; bund: boolean };
export type Wortfuehrer = { typ: AufstandTyp; freunde: AufstandFreund[] };

const EINFLUSSREICH = new Set(["Kapitän", "Liebling im Klub", "Leistungsträger"]);

/** Seine engsten Freunde im selben Kader, staerkste Bindung zuerst. */
export function freundeImKader(gameState: GameState, teamId: string, playerId: string): AufstandFreund[] {
  const stand = spielerBeziehungenVon(gameState);
  if (!stand) return [];
  return gameState.rosters
    .filter((r) => r.teamId === teamId && r.playerId !== playerId)
    .map((r) => ({ id: r.playerId, wert: beziehungFuer(stand, playerId, r.playerId) }))
    .filter((f) => f.wert >= LISTE_AUFSTAND.freundAb)
    .sort((a, b) => b.wert - a.wert || a.id.localeCompare(b.id))
    .slice(0, LISTE_AUFSTAND.maxFreunde)
    .map((f) => ({ id: f.id, name: gameState.players.find((p) => p.id === f.id)?.name ?? f.id, bund: stufeFuerWert(f.wert) === "bund" }));
}

/** Wehrt er sich? `reaktion` = wie er die Liste aufnimmt (Vorschau bzw. das beim Setzen Festgehaltene). */
export function wortfuehrerVon(gameState: GameState, teamId: string, playerId: string, reaktion: { art: ListenReaktionArt; warum: string }): Wortfuehrer | null {
  if (!aufstandAktiv(gameState) || reaktion.art !== "gekraenkt") return null;
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return null;
  const c = charakterVon(player);
  const freunde = freundeImKader(gameState, teamId, playerId);
  const einfluss = EINFLUSSREICH.has(reaktion.warum) || freunde.length >= LISTE_AUFSTAND.freundeFuerEinfluss;
  if (einfluss && !c.ruhig && Math.max(c.werte.RAM, c.werte.AGG) >= LISTE_AUFSTAND.laut) return { typ: "rebell", freunde };
  const treu = (player.traitsPositive ?? []).some((t) => /loyal/i.test(String(t)));
  if (treu || (c.ruhig && einfluss)) return { typ: "bittet", freunde };
  return null;
}

/** Hat er einen Aufstand ausgesessen bekommen? Dann ist er bis Saisonende bei neuen Klubs waehlerischer. */
export function istWaehlerisch(gameState: GameState, playerId: string): boolean {
  if (!aufstandAktiv(gameState)) return false;
  const saison = gameState.seasonState.seasonId;
  return ereignisEintraege(gameState).some(
    (e) => e.katalogNr === AUFSTAND_NR && e.spielerId === playerId && e.seasonId === saison && e.antwort?.optionId === "aussitzen",
  );
}
