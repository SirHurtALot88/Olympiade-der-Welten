"use client";

/** Holt den Saison-Rückblick des gezeigten Teams (`/api/training/rueckblick`), neu je Saison und Kader. */
import { useEffect, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { SaisonSpotlightModel } from "@/lib/foundation/saison-spotlight";

export function useSaisonRueckblick(gameState: GameState, saveId: string | null, teamId: string): SaisonSpotlightModel | null {
  const saisonId = gameState.season?.id ?? "";
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId).join(",");
  const marke = `${saveId}|${teamId}|${saisonId}|${kader}`;
  const [antwort, setAntwort] = useState<{ marke: string; model: SaisonSpotlightModel | null } | null>(null);
  // In Saison 1 gibt es nichts zurückzublicken.
  const fragen = Boolean(saveId) && saisonId !== "season-1";

  useEffect(() => {
    if (!fragen || typeof fetch !== "function") return;
    let verworfen = false;
    void fetch(`/api/training/rueckblick?${new URLSearchParams({ saveId: saveId!, teamId })}`, { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()) as { rueckblick: SaisonSpotlightModel | null }).rueckblick : null))
      .catch(() => null)
      .then((model) => {
        if (!verworfen) setAntwort({ marke, model });
      });
    return () => {
      verworfen = true;
    };
  }, [fragen, saveId, teamId, marke]);

  return antwort?.marke === marke ? antwort.model : null;
}
