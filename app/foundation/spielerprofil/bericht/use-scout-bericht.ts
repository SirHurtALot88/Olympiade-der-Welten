"use client";

import { useEffect, useState } from "react";

import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import type { ScoutPlanBericht } from "@/lib/scouting/scout-plan-ansicht";

export type ScoutBerichtStand = { bericht: ScoutPlanBericht | null; fehler: string | null };

/** Der zuletzt geladene Bericht je Spieler: beim Zurückkommen auf den Reiter steht er sofort da und wird im Hintergrund aufgefrischt. */
const GEMERKT = new Map<string, ScoutPlanBericht>();

/** Holt den Bericht des Scouts vom Server (`/api/scouting/plan`): der Browser rechnet nichts über fremde Spieler selbst. */
export function useScoutBericht(playerId: string): ScoutBerichtStand {
  const kontext = useFoundationStateOptional();
  const gameState = kontext?.gameState;
  const saveId = kontext?.activeSaveId;
  const teamId = kontext?.activeManagerTeamId ?? null;
  const schluessel = `${saveId}|${teamId}|${playerId}`;
  const [stand, setStand] = useState<ScoutBerichtStand & { schluessel: string }>({ schluessel, bericht: GEMERKT.get(schluessel) ?? null, fehler: null });
  // Neu holen, wenn sich Wissen, Kader oder Spieltag ändern (dann steht im Bericht etwas anderes).
  const wissen = gameState?.seasonState.scoutWissen;
  const kader = gameState?.rosters;
  const spieltag = gameState?.season.currentMatchday;

  useEffect(() => {
    if (!saveId || !teamId || !gameState) return;
    const abbruch = new AbortController();
    void (async () => {
      try {
        const steuerung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
        const antwort = await fetch("/api/scouting/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            withRoomContextBody(
              { saveId, teamId, aktion: "ansicht", profile: [], mappe: false, bericht: playerId, activeManagerTeamId: teamId, controlMode: steuerung?.controlMode ?? null },
              readFoundationRoomContextFromLocation(),
            ),
          ),
          signal: abbruch.signal,
        });
        const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean; ansicht?: { bericht: ScoutPlanBericht | null }; error?: string };
        if (abbruch.signal.aborted) return;
        const bericht = daten.ansicht?.bericht ?? null;
        if (!antwort.ok || !daten.success || !bericht) {
          setStand({ schluessel, bericht: GEMERKT.get(schluessel) ?? null, fehler: daten.error ?? "Der Bericht konnte nicht geladen werden." });
          return;
        }
        GEMERKT.set(schluessel, bericht);
        setStand({ schluessel, bericht, fehler: null });
      } catch (fehler) {
        if (!abbruch.signal.aborted) setStand({ schluessel, bericht: GEMERKT.get(schluessel) ?? null, fehler: fehler instanceof Error ? fehler.message : "Der Bericht konnte nicht geladen werden." });
      }
    })();
    return () => abbruch.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schluessel, wissen, kader, spieltag]);

  return stand.schluessel === schluessel ? stand : { bericht: GEMERKT.get(schluessel) ?? null, fehler: null };
}
