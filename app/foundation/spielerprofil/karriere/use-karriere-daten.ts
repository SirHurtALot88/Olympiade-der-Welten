"use client";

import { useEffect, useState } from "react";

import type { KarriereDaten } from "@/lib/foundation/spielerprofil-karriere-typen";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";

export type KarriereLadestand = { daten: KarriereDaten | null; fehler: string | null };

/**
 * Lädt die Karriere vom Server (er hat die Schnappschüsse früherer Saisons). Geht das nicht, rechnet der Browser mit dem, was er
 * hat: dieselbe Funktion, frühere Saisons stehen dann mit Strich da. Neu geladen wird bei neuem Spieltag, Wechsel oder Spieler.
 */
export function useKarriereDaten(playerId: string, aktiv = true): KarriereLadestand {
  const kontext = useFoundationStateOptional();
  const gameState = kontext?.gameState ?? null;
  const saveId = kontext?.activeSaveId ?? null;
  const stand = gameState
    ? [gameState.season.id, gameState.matchdayState?.matchdayId, gameState.seasonState.matchdayResults?.length ?? 0, gameState.transferHistory.length].join("|")
    : "";
  const [ergebnis, setErgebnis] = useState<KarriereLadestand & { playerId: string }>({ playerId, daten: null, fehler: null });

  useEffect(() => {
    if (!aktiv) return;
    let abgebrochen = false;
    const imBrowser = async (grund: string, geschichte: string | null) => {
      if (!gameState) return { daten: null, fehler: grund };
      const { baueKarriereSeite } = await import("@/lib/foundation/spielerprofil-karriere-modell");
      return { daten: baueKarriereSeite(gameState, playerId, { geschichte }), fehler: null };
    };
    void (async () => {
      let neu: KarriereLadestand;
      // Findet der Server den Spielstand nicht, schickt er die Geschichte trotzdem mit: die Texte liegen nur dort.
      let geschichte: string | null = null;
      try {
        if (!saveId) throw new Error("Kein Spielstand gewählt.");
        const antwort = await fetch(`/api/player/karriere?saveId=${encodeURIComponent(saveId)}&playerId=${encodeURIComponent(playerId)}`, { cache: "no-store" });
        const json = (await antwort.json()) as { ok?: boolean; daten?: KarriereDaten; error?: string; geschichte?: string | null };
        geschichte = json.geschichte ?? null;
        if (!antwort.ok || !json.ok || !json.daten) throw new Error(json.error ?? "Karriere konnte nicht geladen werden.");
        neu = { daten: json.daten, fehler: null };
      } catch (fehler) {
        try {
          neu = await imBrowser(fehler instanceof Error ? fehler.message : "Karriere konnte nicht geladen werden.", geschichte);
        } catch {
          neu = { daten: null, fehler: "Karriere konnte nicht geladen werden." };
        }
      }
      if (!abgebrochen) setErgebnis({ playerId, ...neu });
    })();
    return () => {
      abgebrochen = true;
    };
    // `gameState` bewusst nicht als Abhängigkeit: `stand` fasst die Änderungen zusammen, die eine neue Rechnung brauchen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId, saveId, stand, aktiv]);

  return ergebnis.playerId === playerId ? ergebnis : { daten: null, fehler: null };
}
