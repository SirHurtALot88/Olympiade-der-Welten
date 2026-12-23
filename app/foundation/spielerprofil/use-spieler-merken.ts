"use client";

import { useCallback, useMemo } from "react";

import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { normalisiereMerklistenBesitzer } from "@/lib/merkliste/merkliste-service";
import { istFavorit, setzeFavorit } from "@/lib/merkliste/spieler-favoriten";

/** „Merken“ ohne Netzaufruf (der Autosave nimmt es mit): derselbe Stern wie Draft, Markt und Scout-Mappe (`spieler-favoriten`). */
export function useSpielerMerken(playerId: string, ownerId: string | null | undefined) {
  const kontext = useFoundationStateOptional();
  const besitzer = normalisiereMerklistenBesitzer(ownerId);
  const teamId = kontext?.activeManagerTeamId ?? null;
  const saveId = kontext?.activeSaveId ?? null;
  const gameState = kontext?.gameState ?? null;
  const setGameState = kontext?.setGameState ?? null;
  const gemerkt = useMemo(
    () => (gameState ? istFavorit(gameState, { teamId, ownerId: besitzer }, playerId) : false),
    [gameState, teamId, besitzer, playerId],
  );
  const umschalten = useCallback(() => {
    setGameState?.((aktuell) => {
      const sicht = { teamId, ownerId: besitzer };
      return setzeFavorit({ ...sicht, gameState: aktuell, playerId, an: !istFavorit(aktuell, sicht, playerId), saveId });
    });
  }, [setGameState, teamId, besitzer, playerId, saveId]);
  return { gemerkt, umschalten, verfuegbar: setGameState != null };
}
