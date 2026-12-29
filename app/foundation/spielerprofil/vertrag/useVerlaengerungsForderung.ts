"use client";

import { useEffect, useState } from "react";

import { postJson, schreibKontext } from "@/app/foundation/transfermarkt-modern/tm-daten";
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import type { GameState } from "@/lib/data/olyDataTypes";

import type { AngebotWeg } from "../TabVertrag";

/**
 * WAS ER BEIM VERLAENGERN WIRKLICH VERLANGT (29.12.): der Vertrag-Reiter zeigte das marktuebliche Gehalt als Forderung
 * (Tala 7,6 C), am Tisch waren es 4,14 C. Hier kommt die Zahl aus demselben Weg wie das Fenster selbst: am Spieler-Tisch
 * dessen `lesen`, sonst die Lese-Abfrage `forderung` von `/api/contracts/renewal`. Beide schreiben nichts. `null`, solange nichts da ist.
 */
export type VerlaengerungsForderung = { gehalt: number; laufzeit: number };

type Ziel = { saveId: string; teamId: string; playerId: string; controlMode: string | null; roomContext: Parameters<typeof schreibKontext>[1]["roomContext"] };

async function liesAmTisch({ saveId, teamId, playerId, controlMode, roomContext }: Ziel): Promise<VerlaengerungsForderung | null> {
  const { daten } = await postJson<{ ansicht?: { offen: boolean; verlangt: number | null; paket: { laufzeit: number } } | null }>(
    "/api/contracts/spieler-tisch",
    schreibKontext({ saveId, teamId, playerId, aktion: "lesen" }, { teamId, controlMode, roomContext }),
  );
  const a = daten.ansicht;
  return a?.offen && a.verlangt != null ? { gehalt: a.verlangt, laufzeit: a.paket.laufzeit } : null;
}

/** Wie das aeltere Fenster: erst ohne Laufzeit fragen, dann mit seiner Wunschlaufzeit. */
async function liesVorschau({ saveId, teamId, playerId, controlMode, roomContext }: Ziel): Promise<VerlaengerungsForderung | null> {
  type Antwort = {
    summary?: {
      contractLength?: number;
      inSaison?: unknown;
      fruehVerlaengerung?: { mindestLaufzeit?: number } | null;
      laufzeitForderung?: { wunsch?: number } | null;
      negotiationPreview?: { expectedSalary?: number | null; contractPreference?: { idealLength?: number; shapePreference?: string } | null } | null;
    } | null;
  };
  const frage = (zusatz: Record<string, unknown>) =>
    postJson<Antwort>(
      "/api/contracts/renewal",
      schreibKontext({ saveId, teamId, playerId, action: "forderung", contractShape: "balanced", ...zusatz }, { teamId, controlMode, roomContext }),
    ).then((r) => r.daten.summary ?? null);
  let vorschau = await frage({});
  const wunsch = vorschau?.negotiationPreview?.contractPreference;
  if (vorschau && wunsch) {
    const laenge = Math.max(vorschau.fruehVerlaengerung?.mindestLaufzeit ?? (vorschau.inSaison ? 2 : 1), Math.min(5, vorschau.laufzeitForderung?.wunsch ?? wunsch.idealLength ?? 2));
    vorschau = await frage({ contractLength: laenge, ...(wunsch.shapePreference ? { contractShape: wunsch.shapePreference } : {}) });
  }
  const gehalt = vorschau?.negotiationPreview?.expectedSalary;
  return gehalt != null && vorschau?.contractLength != null ? { gehalt, laufzeit: vorschau.contractLength } : null;
}

export function useVerlaengerungsForderung(e: {
  aktiv: boolean;
  gameState: GameState | null | undefined;
  teamId: string;
  playerId: string;
  angebotWeg: AngebotWeg | undefined;
}): VerlaengerungsForderung | null {
  const { aktiv, gameState, teamId, playerId } = e;
  const kontext = e.angebotWeg?.abschluss?.kontext;
  const saveId = kontext?.saveId ?? null;
  const controlMode = kontext?.controlMode ?? null;
  const roomContext = kontext?.roomContext ?? null;
  const schluessel = `${saveId}|${teamId}|${playerId}`;
  const [stand, setStand] = useState<{ schluessel: string; wert: VerlaengerungsForderung | null } | null>(null);

  useEffect(() => {
    if (!aktiv || !saveId || !gameState) return;
    let weg = false;
    const ziel = { saveId, teamId, playerId, controlMode, roomContext };
    void (spielerTischAktiv(gameState) ? liesAmTisch(ziel) : liesVorschau(ziel))
      .catch(() => null)
      .then((wert) => {
        if (!weg) setStand({ schluessel, wert });
      });
    return () => {
      weg = true;
    };
    // roomContext wird bei jedem Rendern neu gebaut; neu gelesen wird, wenn sich der Spielstand aendert.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktiv, saveId, teamId, playerId, gameState, controlMode]);

  return aktiv && stand?.schluessel === schluessel ? stand.wert : null;
}
