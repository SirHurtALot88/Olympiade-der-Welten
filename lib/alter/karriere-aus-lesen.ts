/**
 * KARRIEREENDE DURCH SCHWERE VERLETZUNG, LESEN (29.12., Teil `karriere-verletzung` des Stempels `menschenRegel`;
 * Regel docs/regeln/karriere-ende.md). Reine Fragen an das Buch `seasonState.karriereBuch`, ohne schwere Abhaengigkeiten,
 * damit Verkauf, Vertrag, Leihe und Anzeige sie benutzen koennen. Client- und serversicher.
 */
import type { GameState, KarriereEndeEntscheidung } from "@/lib/data/olyDataTypes";

export const KARRIERE_VERLETZUNG_TEIL = "karriere-verletzung";

type Stand = { season?: GameState["season"]; seasonState?: GameState["seasonState"] };

/** Der Eintrag eines Spielers, dessen Karriere in DIESER Saison durch eine Verletzung endet und der noch da ist. */
export function sportinvalidEintrag(gameState: Stand, playerId: string | null | undefined): KarriereEndeEntscheidung | null {
  const buch = gameState.seasonState?.karriereBuch;
  if (!playerId || !buch || buch.ausgefuehrt || buch.seasonId !== gameState.season?.id) return null;
  return buch.entscheidungen.find((e) => e.playerId === playerId && e.verletzung) ?? null;
}

/** Faellt er bis Saisonende aus und geht dann? Dann ist er nicht mehr zu verkaufen, zu verleihen oder zu verlaengern. */
export function istSportinvalide(gameState: Stand, playerId: string | null | undefined): boolean {
  return sportinvalidEintrag(gameState, playerId) !== null;
}

export const SPORTINVALIDE_TEXT = "Karriereende nach schwerer Verletzung: Der Vertrag läuft bis Saisonende und endet dann ohne Kosten.";

/** Der Fall dieser Saison, auch nach dem Vollzug am Saisonende: fuer Ziele und Sponsor, die er nicht kosten darf. */
export function karriereVerletzungEintrag(gameState: Pick<GameState, "season" | "seasonState"> | null | undefined, playerId: string): KarriereEndeEntscheidung | null {
  const buch = gameState?.seasonState?.karriereBuch;
  if (!buch || buch.seasonId !== gameState?.season?.id) return null;
  return buch.entscheidungen.find((e) => e.playerId === playerId && Boolean(e.verletzung)) ?? null;
}

/**
 * RUHESTAENDLER zwischen Vollzug (Saisonende) und Wiedergeburt (Saisonwechsel): sie stehen ohne Vertrag noch in `players`, sind aber niemandes
 * Kandidat mehr. Mit dem Nachfolger verschwindet ihre Kennung; wer sie vorher verpflichtet, haelt danach einen Eintrag ins Leere.
 */
export function ruhestaendlerIds(gameState: Pick<Stand, "seasonState">): ReadonlySet<string> {
  const buch = gameState.seasonState?.karriereBuch;
  if (!buch || !buch.ausgefuehrt || buch.wiedergeboren) return new Set();
  return new Set(buch.entscheidungen.filter((e) => e.ende).map((e) => e.playerId));
}
