"use client";

import { useEffect, useRef, useState } from "react";

import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";

/**
 * Lädt die Profildaten des Vergleichsspielers (Reiter „Vergleich“ und Netz der Startseite). Derselbe Weg wie beim Öffnen eines
 * Profils: fremde Attribute kommen vom Server, die Sichtbarkeit richtet sich nach dem Manager. REINE ANZEIGE.
 */
export function useGegnerDaten(wahlId: string | null): { gegner: PlayerDetailDrawerData | null; fehler: boolean } {
  const kontext = useFoundationStateOptional();
  const kontextRef = useRef(kontext);
  useEffect(() => {
    kontextRef.current = kontext;
  });
  const [geladen, setGeladen] = useState<{ id: string; data: PlayerDetailDrawerData } | null>(null);
  const [fehler, setFehler] = useState<{ id: string } | null>(null);
  useEffect(() => {
    if (!wahlId) return;
    let abgebrochen = false;
    void (async () => {
      const k = kontextRef.current;
      if (!k) return;
      try {
        const { buildHydratedPlayerDrawerData } = await import("@/lib/foundation/build-hydrated-player-drawer-data");
        const ergebnis = await buildHydratedPlayerDrawerData({
          gameState: k.gameState,
          playerId: wahlId,
          source: k.readMeta.source,
          manageableTeamIds: k.foundationManageableTeamIds,
          saveId: k.activeSaveId,
        });
        if (abgebrochen) return;
        if (ergebnis) setGeladen({ id: wahlId, data: ergebnis });
        else setFehler({ id: wahlId });
      } catch {
        if (!abgebrochen) setFehler({ id: wahlId });
      }
    })();
    return () => {
      abgebrochen = true;
    };
  }, [wahlId]);
  return {
    gegner: wahlId && geladen && geladen.id === wahlId ? geladen.data : null,
    fehler: Boolean(wahlId && fehler && fehler.id === wahlId),
  };
}
