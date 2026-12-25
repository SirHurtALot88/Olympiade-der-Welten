"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { ArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import {
  leseArenaVerletzungsstand,
  type ArenaVerletzungsstandAntwort,
} from "@/lib/foundation/battle-arena/arena-verletzungsstand-antwort";

/**
 * Der Verletzungsstand der gezeigten Teams vom Server (gezeigt = gebucht, s. `arena-verletzungsstand-antwort.ts`).
 * Der Browser wuerfelt nie selbst: ihm fehlen die Boegen der Gegner. Solange `laedt` gilt, darf kein Motor gebaut werden.
 * Schlaegt die Anfrage fehl, bleibt `fehler` gesetzt und `laedt` wahr, damit nie ein anderes Spiel als das gebuchte laeuft.
 */
export function useArenaVerletzungsstand(input: {
  gameState: GameState;
  saveId: string | null | undefined;
  matchdayIds: ReadonlyArray<string | null | undefined>;
  teamIds: ReadonlyArray<string | null | undefined>;
}): { fuer: (matchdayId: string | null | undefined) => ArenaVerletzungsstand | null; laedt: boolean; fehler: boolean; erneut: () => void } {
  const { gameState, saveId } = input;
  const eindeutig = (liste: ReadonlyArray<string | null | undefined>) =>
    [...new Set(liste.filter((id): id is string => Boolean(id)))].sort().join("|");
  const matchdays = eindeutig(input.matchdayIds);
  const teams = eindeutig(input.teamIds);

  // Was den Stand auf dem Server aendern kann: Aufstellungen dieser Spieltage, gebuchte Wuerfe und Ergebnisse, Verfuegbarkeit.
  const standKennung = useMemo(() => {
    const tage = new Set(matchdays.split("|"));
    const season = gameState.seasonState;
    return JSON.stringify([
      (season?.lineupDrafts ?? [])
        .filter((draft) => tage.has(draft.matchdayId))
        .map((draft) => [draft.teamId, draft.matchdayId, draft.modifiers, draft.entries.map((e) => `${e.disciplineSide}:${e.playerId}`)]),
      (season?.injuryEvents ?? []).filter((event) => tage.has(event.matchdayId)).length,
      (season?.matchdayResults ?? []).filter((result) => tage.has(result.matchdayId)).length,
      (season?.playerAvailabilityState ?? []).map((entry) => `${entry.playerId}:${entry.injuryStatus}:${entry.fatigue}`),
    ]);
  }, [gameState.seasonState, matchdays]);

  const schluessel = saveId && saveId !== "loading-save" && matchdays && teams ? `${saveId}#${matchdays}#${teams}#${standKennung}` : null;
  const [geladen, setGeladen] = useState<{ schluessel: string; staende: ArenaVerletzungsstandAntwort | null } | null>(null);

  const [versuchNr, setVersuchNr] = useState(0);
  const erneut = useCallback(() => {
    setGeladen(null);
    setVersuchNr((nr) => nr + 1);
  }, []);

  useEffect(() => {
    if (!schluessel || !saveId) return undefined;
    let abgebrochen = false;
    const params = new URLSearchParams({ saveId });
    for (const id of matchdays.split("|")) params.append("matchdayId", id);
    for (const id of teams.split("|")) params.append("teamId", id);
    const hole = async (versuch: number): Promise<void> => {
      try {
        const antwort = await fetch(`/api/singleplayer-state/arena-verletzungsstand?${params.toString()}`, { cache: "no-store" });
        const nutzlast = antwort.ok ? ((await antwort.json()) as { staende?: ArenaVerletzungsstandAntwort }) : null;
        if (!nutzlast?.staende) throw new Error(`arena-verletzungsstand ${antwort.status}`);
        if (!abgebrochen) setGeladen({ schluessel, staende: nutzlast.staende });
      } catch (error) {
        if (abgebrochen) return;
        if (versuch < 3) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * versuch));
          if (!abgebrochen) await hole(versuch + 1);
          return;
        }
        console.error("[arena] Verletzungsstand nicht geladen", error);
        setGeladen({ schluessel, staende: null });
      }
    };
    void hole(1);
    return () => {
      abgebrochen = true;
    };
  }, [schluessel, saveId, matchdays, teams, versuchNr]);

  const staende = geladen?.staende ?? null;
  const fuer = useCallback(
    (matchdayId: string | null | undefined) => (staende && matchdayId ? leseArenaVerletzungsstand(staende, matchdayId) : null),
    [staende],
  );
  return {
    fuer,
    laedt: schluessel != null && (geladen?.schluessel !== schluessel || geladen.staende == null),
    fehler: schluessel != null && geladen?.schluessel === schluessel && geladen.staende == null,
    erneut,
  };
}
