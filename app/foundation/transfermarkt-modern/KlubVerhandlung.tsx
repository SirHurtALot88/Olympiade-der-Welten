"use client";

/**
 * Spieler MIT Vertrag werden mit seinem Klub verhandelt, nicht wie Vereinslose am Kauftisch (der lehnt sie ab). Der Markt öffnet
 * dafür dasselbe Verhandlungsfenster wie der Vertrag-Reiter im Spielerprofil.
 */
import { useEffect, useState } from "react";

import type { ProfilHost } from "@/app/foundation/shared/GrossesProfil";
import { useSpielerprofilModell } from "@/app/foundation/spielerprofil/use-spielerprofil-modell";
import { VerhandlungsFenster } from "@/app/foundation/spielerprofil/VerhandlungsFenster";
import type { AngebotWeg } from "@/app/foundation/spielerprofil/TabVertrag";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { auslandDirektkaufMoeglich, auslandVertragVon } from "@/lib/market/ausland-direktkauf";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";

/** Steht der Spieler bei einem anderen Klub unter Vertrag und läuft in diesem Spielstand die Klub-Verhandlung? */
export function brauchtKlubVerhandlung(gameState: GameState | null | undefined, weg: AngebotWeg | null | undefined, playerId: string): boolean {
  if (!gameState || !weg?.meinTeamId) return false;
  if (angebotVorgangFuer(gameState, gameState.matchdayState?.matchdayId ?? null) !== "neu") return false;
  // Auch ein Klub im Ausland ist ein Klub: seine Spieler stehen nicht in `rosters`, verhandelt wird trotzdem mit ihm.
  return (
    gameState.rosters.some((entry) => entry.playerId === playerId && entry.teamId !== weg.meinTeamId) ||
    (auslandDirektkaufMoeglich(gameState) && auslandVertragVon(gameState, playerId) != null)
  );
}

function Fenster({ data, gameState, weg, onZu, onAnTisch }: { data: PlayerDetailDrawerData; gameState: GameState; weg: AngebotWeg; onZu: () => void; onAnTisch?: () => void }) {
  const modell = useSpielerprofilModell(data);
  return <VerhandlungsFenster data={data} gameState={gameState} modell={modell} weg={weg} onZu={onZu} onAnTisch={onAnTisch} />;
}

export function KlubVerhandlung({ hostProps, playerId, weg, onZu, onAnTisch }: { hostProps: ProfilHost; playerId: string; weg: AngebotWeg; onZu: () => void; onAnTisch?: () => void }) {
  const { gameState, activeSaveId } = hostProps;
  const [data, setData] = useState<PlayerDetailDrawerData | null>(null);

  useEffect(() => {
    let abgebrochen = false;
    void (async () => {
      const { buildHydratedPlayerDrawerData } = await import("@/lib/foundation/build-hydrated-player-drawer-data");
      const geladen = await buildHydratedPlayerDrawerData({
        gameState,
        playerId,
        activePlayerId: null,
        source: hostProps.readMetaSource,
        manageableTeamIds: [...hostProps.foundationManageableTeamIds],
        saveId: activeSaveId,
        // Dieselbe Sichtstufe wie das große Profil im Markt: fremde Werte bleiben im Scouting-Nebel.
        fogErzwingen: !isScoutingNebelAus(gameState),
      });
      if (!abgebrochen) setData(geladen ?? null);
    })().catch((fehler) => console.warn("Verhandlung konnte nicht geladen werden.", fehler));
    return () => {
      abgebrochen = true;
    };
    // Beim Öffnen laden, nicht bei jedem Tick (wie das große Profil).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId]);

  return data && data.playerId === playerId ? <Fenster onAnTisch={onAnTisch} data={data} gameState={gameState} weg={weg} onZu={onZu} /> : null;
}
