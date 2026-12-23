import type { GameState, TransferWishlistEntry } from "@/lib/data/olyDataTypes";
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { preisWertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { leseGemerkteIds, merke, normalisiereMerklistenBesitzer, vergiss } from "@/lib/merkliste/merkliste-service";
import { getScoutingWatchlistForTeam, syncWishlistToScoutingWatchlist } from "@/lib/scouting/scouting-watchlist-service";
import { getNextWishlistPriorityRank } from "@/lib/scouting/scouting-wishlist-slots";

/**
 * EIN STERN, EINE LISTE (Chris, 23.12.).
 *
 * Der ★ in der Scout-Mappe, die Merkliste im Draft, der Stern im Markt und „Merken“ im Profil bedeuten dasselbe.
 * Bis dahin schrieb jede Stelle in einen anderen Speicher (Lesezeichen `gameState.merkliste`, Wunschliste
 * `transferWishlist`, Beobachtungsliste `scoutingWatchlist`); wer in der Mappe Favoriten setzte, fand sie im Draft nicht.
 *
 * Es entsteht KEINE vierte Liste. Diese Datei ist die eine Lese- und Schreibstelle über die drei vorhandenen:
 *   - gelesen wird die Vereinigung, damit auch früher gesetzte Sterne überall ankommen;
 *   - geschrieben wird in alle, die für den Spieler Sinn ergeben, und entfernt aus allen.
 * Ein eigener Spieler ist kein Transferziel: er bekommt nur das Lesezeichen.
 */

export type FavoritenSicht = {
  teamId: string | null | undefined;
  /** Wessen Lesezeichen (Mehrspieler: je Manager). Fehlt er, gilt der Besitzer des Teams. */
  ownerId?: string | null;
};

function besitzerVon(gameState: GameState, sicht: FavoritenSicht): string {
  if (sicht.ownerId?.trim()) return normalisiereMerklistenBesitzer(sicht.ownerId);
  const ausTeam = sicht.teamId ? getTeamControlSettings(gameState, sicht.teamId)?.ownerId : null;
  return normalisiereMerklistenBesitzer(ausTeam === "ai" ? null : ausTeam);
}

export function leseFavoritenIds(gameState: GameState, sicht: FavoritenSicht): Set<string> {
  const ids = leseGemerkteIds(gameState, besitzerVon(gameState, sicht), "spieler");
  if (!sicht.teamId) return ids;
  for (const eintrag of gameState.seasonState.transferWishlist ?? []) {
    if (eintrag.teamId === sicht.teamId && !eintrag.ki) ids.add(eintrag.playerId);
  }
  for (const eintrag of getScoutingWatchlistForTeam(gameState, sicht.teamId)) ids.add(eintrag.playerId);
  return ids;
}

export function istFavorit(gameState: GameState, sicht: FavoritenSicht, playerId: string): boolean {
  return leseFavoritenIds(gameState, sicht).has(playerId);
}

export type FavoritEintragWerte = Partial<
  Pick<TransferWishlistEntry, "playerName" | "className" | "race" | "marketValue" | "salary" | "bracket" | "pow" | "spe" | "men" | "soc">
>;

export function setzeFavorit(
  input: FavoritenSicht & {
    gameState: GameState;
    playerId: string;
    an: boolean;
    saveId?: string | null;
    /** Anzeigewerte aus dem Brett oder Markt; fehlt er, gelten die Spielerdaten des Spielstands. */
    eintrag?: FavoritEintragWerte | null;
  },
): GameState {
  const { gameState, playerId, teamId } = input;
  const ownerId = besitzerVon(gameState, input);
  const seasonId = gameState.season.id;
  const eigeneZeile = (e: TransferWishlistEntry) => e.playerId === playerId && e.teamId === teamId && !e.ki;
  const wunsch = gameState.seasonState.transferWishlist ?? [];

  if (!input.an) {
    let next = vergiss({ gameState, ownerId, art: "spieler", id: playerId });
    if (!teamId) return next;
    const beobachtet = next.seasonState.scoutingWatchlist ?? [];
    const behalten = beobachtet.filter((e) => !(e.playerId === playerId && e.teamId === teamId && e.seasonId === seasonId));
    if (behalten.length === beobachtet.length && !wunsch.some(eigeneZeile)) return next;
    next = {
      ...next,
      seasonState: { ...next.seasonState, transferWishlist: wunsch.filter((e) => !eigeneZeile(e)), scoutingWatchlist: behalten },
    };
    return syncWishlistToScoutingWatchlist(next, teamId);
  }

  const next = merke({ gameState, ownerId, art: "spieler", id: playerId });
  if (!teamId || wunsch.some(eigeneZeile)) return next;
  if (gameState.rosters.some((r) => r.playerId === playerId && r.teamId === teamId)) return next;
  const spieler = gameState.players.find((p) => p.id === playerId);
  if (!spieler) return next;
  const w = input.eintrag ?? {};
  const zeile: TransferWishlistEntry = {
    id: `wishlist-${playerId}-${Date.now()}`,
    saveId: input.saveId ?? "",
    seasonId,
    playerId,
    playerName: w.playerName ?? spieler.name,
    className: w.className ?? spieler.className ?? "",
    race: w.race ?? spieler.race ?? "",
    marketValue: w.marketValue ?? preisWertFuer(gameState, spieler),
    salary: w.salary ?? grundGehaltFuer(gameState, spieler) ?? spieler.displaySalary ?? null,
    bracket: w.bracket ?? null,
    pow: w.pow ?? null,
    spe: w.spe ?? null,
    men: w.men ?? null,
    soc: w.soc ?? null,
    teamId,
    createdAt: new Date().toISOString(),
    priorityRank: getNextWishlistPriorityRank(gameState, teamId),
  };
  return syncWishlistToScoutingWatchlist(
    { ...next, seasonState: { ...next.seasonState, transferWishlist: [zeile, ...wunsch] } },
    teamId,
  );
}
