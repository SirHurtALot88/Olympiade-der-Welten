"use client";

import { useEffect, useState } from "react";

import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { AwardsReiterModell } from "@/lib/foundation/spielerprofil-awards-modell";

/** Je Spieler und Spielstand-Fassung einmal geholt; ein neuer Spieltag oder eine Vergabe aendert den Schluessel. */
const gemerkt = new Map<string, AwardsReiterModell>();
const MERKEN_HOECHSTENS = 40;

/**
 * Holt das Modell des Reiters erst beim Oeffnen vom Server (`/api/singleplayer-state/player-awards`). `vorgabe` (Tests) ueberspringt
 * den Abruf. `fehler`, wenn kein Spielstand bekannt ist oder der Abruf scheitert.
 */
export function useAwardsReiter(playerId: string, vorgabe?: AwardsReiterModell | null): { modell: AwardsReiterModell | null; fehler: boolean } {
  const kontext = useFoundationStateOptional();
  const saveId = kontext?.activeSaveId && kontext.activeSaveId !== "loading-save" ? kontext.activeSaveId : null;
  const teamId = kontext?.activeManagerTeamId ?? "";
  const gs = kontext?.gameState;
  const fassung = [
    gs?.seasonState?.seasonId,
    gs?.matchdayState?.matchdayId,
    gs?.seasonState?.matchdayResults?.length,
    gs?.seasonState?.awardsVergabe?.gebuchtAm,
  ].join("|");
  const schluessel = `${saveId}|${playerId}|${teamId}|${fassung}`;
  const [geladen, setGeladen] = useState<{ schluessel: string; modell: AwardsReiterModell | null } | null>(null);

  useEffect(() => {
    if (vorgabe || !saveId || gemerkt.has(schluessel)) return;
    const abbruch = new AbortController();
    const params = new URLSearchParams({ saveId, playerId, ...(teamId ? { teamId } : {}) });
    fetch(`/api/singleplayer-state/player-awards?${params.toString()}`, { cache: "no-store", signal: abbruch.signal })
      .then(async (antwort) => {
        const payload = antwort.ok ? ((await antwort.json()) as { modell?: AwardsReiterModell }) : null;
        const modell = payload?.modell ?? null;
        if (modell) {
          gemerkt.set(schluessel, modell);
          while (gemerkt.size > MERKEN_HOECHSTENS) gemerkt.delete(gemerkt.keys().next().value!);
        }
        setGeladen({ schluessel, modell });
      })
      .catch(() => {
        if (!abbruch.signal.aborted) setGeladen({ schluessel, modell: null });
      });
    return () => abbruch.abort();
  }, [vorgabe, saveId, playerId, teamId, schluessel]);

  if (vorgabe) return { modell: vorgabe, fehler: false };
  const passend = geladen?.schluessel === schluessel ? geladen : null;
  const modell = gemerkt.get(schluessel) ?? passend?.modell ?? null;
  return { modell, fehler: !saveId || (passend != null && passend.modell == null) };
}
