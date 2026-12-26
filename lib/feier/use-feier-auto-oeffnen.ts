"use client";

/**
 * Die Saisonende-Feier oeffnet sich EINMAL von selbst (Chris, 29.11.: „Die Meisterfeier kann von mir aus automatisch oeffnen“), fuer jeden
 * menschlichen Manager einmal und ueberspringbar. „Gesehen“ steht je Besitzer im Spielstand (`seasonState.feierGesehen`), nicht in einer
 * Browser-Variable: oeffnet sie sich fuer Franky, oeffnet sie sich fuer Chris trotzdem noch einmal.
 *
 * Mitten im Spiel (Arena, Buehne, Einsatzliste) oeffnet sie sich nicht; sie wartet, bis der Manager die Ansicht verlaesst.
 */
import { useEffect, useRef } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { ermittleFeierAnsicht, feierOeffnetSichVonSelbst } from "@/lib/feier/feier-ansicht";
import { feierBesitzerFuerTeam, hatFeierGesehen } from "@/lib/feier/feier-gesehen";
import { zeigtDieBesten } from "@/lib/foundation/nach-dem-spieltag/besten-modell";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";

/** Ansichten, in denen gespielt oder aufgestellt wird: dort stoert die Feier. */
const NICHT_STOEREN = new Set<string>(["matchdayArena", "disciplineStage", "battleArena", "lineup", "lineupV2", "saisonFeier", "erinnerungsfotos"]);

export function useFeierAutoOeffnen(input: {
  gameState: GameState;
  activeView: string;
  activeManagerTeamId: string | null | undefined;
  readOnly: boolean;
  oeffne: () => void;
}) {
  const { gameState, activeView, activeManagerTeamId, readOnly, oeffne } = input;
  const schonGemacht = useRef<Set<string>>(new Set());
  const oeffneRef = useRef(oeffne);
  useEffect(() => {
    oeffneRef.current = oeffne;
  });

  useEffect(() => {
    if (readOnly || !activeManagerTeamId || NICHT_STOEREN.has(activeView)) return;
    // DIE BESTEN (26.12.): nach dem letzten Spieltag zuerst die Bestenliste, die Feier wartet auf Home.
    if (activeView === "nachDemSpieltag" && zeigtDieBesten(gameState)) return;
    if (!getManualControlTeamIds(gameState).has(activeManagerTeamId)) return;
    const besitzer = feierBesitzerFuerTeam(gameState, activeManagerTeamId);
    if (!besitzer) return;
    const schluessel = `${besitzer}|${gameState.season.id}`;
    if (schonGemacht.current.has(schluessel)) return;
    // Billige Vorpruefung zuerst (Regel, Saison durch, noch nicht gesehen); die Fotos nur rechnen, wenn sie noetig ist.
    if (!feierOeffnetSichVonSelbst(gameState, hatFeierGesehen(gameState, besitzer, gameState.season.id))) return;
    if (!ermittleFeierAnsicht(gameState)) return;
    schonGemacht.current.add(schluessel);
    oeffneRef.current();
  }, [gameState, activeView, activeManagerTeamId, readOnly]);
}
