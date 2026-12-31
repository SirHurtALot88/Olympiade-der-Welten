"use client";

/**
 * Scout-Note im Draft-Brett (Chris 23.12.): wer in der Scout-Mappe Favoriten auswählt, findet sie im Draft mit derselben Note
 * und demselben Urteil wieder. Beides kommt aus derselben Antwort wie die Mappe (`/api/scouting/plan`), hier wird nichts gerechnet.
 */
import { useEffect, useState } from "react";

import { withRoomContextBody, type FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import type { ScoutPlanAnsicht, ScoutPlanUrteil } from "@/lib/scouting/scout-plan-ansicht";
import type { ScoutNote } from "@/lib/scouting/scout-plan-note";

export type DraftScoutNote = { note: ScoutNote | null; urteil: ScoutPlanUrteil };

/** `null` = Spielstand ohne Scout-Kraft (keine Spalte); leere Map = noch nicht geladen oder niemand gesichtet. */
export function useDraftScoutNoten(input: {
  aktiv: boolean;
  saveId: string;
  teamId: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  /** Ändert sich dieser Wert (Scout-Lauf, eigener Pick), wird neu gefragt. */
  stand: string;
  /** `true`: gerade nicht fragen (der Server hat Dringenderes); die letzten Noten desselben Teams bleiben stehen. */
  warte?: boolean;
}): Map<string, DraftScoutNote> | null {
  const { aktiv, saveId, teamId, roomContext, stand, warte = false } = input;
  // Je Team: nach einem Klubwechsel nie die Noten des vorigen Klubs zeigen.
  const [noten, setNoten] = useState<{ teamId: string | null; map: Map<string, DraftScoutNote> }>(() => ({ teamId, map: new Map() }));
  const leer = useState<Map<string, DraftScoutNote>>(() => new Map())[0];
  const raum = JSON.stringify(roomContext ?? null);

  useEffect(() => {
    if (!aktiv || !teamId || warte) return;
    const abbruch = new AbortController();
    void (async () => {
      try {
        const antwort = await fetch("/api/scouting/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            withRoomContextBody({ saveId, teamId, activeManagerTeamId: teamId, aktion: "ansicht", mappe: true, profile: [] }, JSON.parse(raum) as FoundationRoomContext | null),
          ),
          signal: abbruch.signal,
        });
        const daten = (await antwort.json().catch(() => null)) as { success?: boolean; ansicht?: ScoutPlanAnsicht } | null;
        if (!antwort.ok || !daten?.success || !daten.ansicht?.mappe) return;
        setNoten({ teamId, map: new Map(daten.ansicht.mappe.map((s) => [s.id, { note: s.note, urteil: s.urteil }])) });
      } catch {
        // Ohne Antwort bleibt der letzte Stand stehen; die Note ist Beiwerk, das Brett läuft ohne sie weiter.
      }
    })();
    return () => abbruch.abort();
  }, [aktiv, saveId, teamId, raum, stand, warte]);

  return aktiv ? (noten.teamId === teamId ? noten.map : leer) : null;
}
