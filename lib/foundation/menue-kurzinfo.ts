import type { GameState } from "@/lib/data/olyDataTypes";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";

/**
 * Die aktuelle Zeile je Menüpunkt im aufgeklappten Bereich (nur eigenes, aktives Team). Nur billige, schon gebuchte Werte;
 * fehlt einer, zeigt die Leiste die feste Beschreibung aus der Nav-Konfiguration.
 */
export function baueMenueKurzinfo(input: {
  gameState: GameState;
  teamId: string | null | undefined;
  ungelesen: number;
  /** Kasse genau so, wie sie in der Kopfzeile steht. */
  kasseLabel?: string | null;
}): Partial<Record<string, string>> {
  const { gameState, teamId, ungelesen, kasseLabel } = input;
  const info: Partial<Record<string, string>> = {};
  if (ungelesen > 0) info.inboxV2 = `${ungelesen} ungelesen`;

  const spieltag = gameState.season.currentMatchday;
  const spieltage = gameState.season.matchdayIds?.length;
  if (spieltag && spieltage) info.diszis = `Spieltag ${spieltag} von ${spieltage}`;
  if (spieltag) info.homeV2 = `Spieltag ${spieltag}`;
  if (kasseLabel) info.finances = `Kasse ${kasseLabel}`;
  if (!teamId) return info;

  const kader = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId);
  if (kader.length) {
    const verletzt = kader.filter((eintrag) => istVerletzt(gameState, eintrag.playerId, teamId)).length;
    info.teams = verletzt ? `${kader.length} Spieler, ${verletzt} verletzt` : `${kader.length} Spieler`;
  }

  return info;
}
