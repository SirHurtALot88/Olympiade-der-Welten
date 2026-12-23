import type { Dispatch, SetStateAction } from "react";

import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import type { GameFlowStepStatus } from "@/lib/foundation/game-flow-controller";
import { formatGameFlowBlockerList } from "@/lib/foundation/game-flow-blocker-labels";
import type { FoundationReadMeta } from "@/lib/foundation/tabs/foundation-page-types";
import { getGameFlowStatusClass } from "@/lib/foundation/tabs/cockpit-ui-helpers";

export type FoundationGlobalNextUiInput = {
  primaryInboxItem: GameInboxItem | null;
  gameFlowActionStep: {
    stepId?: string;
    label: string;
    status: GameFlowStepStatus;
    blockers: string[];
    optional?: boolean;
  };
  cockpitBusyKey: string | null;
  seasonTransitionBusy: boolean;
  matchdayArenaBlockerSummary: { reasons: string[] };
  transferWindowHint: { open: boolean; label: string };
};

export type FoundationGlobalNextUi = {
  globalNextDisabled: boolean;
  globalNextLabel: string;
  globalNextTitle: string;
  globalNextStatusClass: string;
};

export function deriveGlobalNextUi(input: FoundationGlobalNextUiInput): FoundationGlobalNextUi {
  const globalNextDisabled = input.primaryInboxItem
    ? false
    : input.gameFlowActionStep.status === "applying" ||
      input.cockpitBusyKey != null ||
      input.seasonTransitionBusy;
  /**
   * DER KNOPF SAGT, WAS ER TUT — nicht, was gerade schiefsteht.
   *
   * Hier stand `primaryInboxItem?.title`. Der Titel eines Posteingangs-Eintrags ist aber ein
   * ZUSTAND, und er ist absichtlich lang: „Board-Ziel verfehlt: ${objective.label}" — der Grund
   * steht in `game-inbox-service.ts:1060` und ist fuer die Liste richtig, weil sonst mehrere
   * Board-Ziele wortgleiche Karten ergaeben.
   *
   * Auf dem Knopf war er falsch. GEMESSEN am echten Spielstand: 27 Eintraege koennen auf die
   * Leiste, die Beschriftung war im Median 15 Zeichen lang — und im laengsten Fall 74. Der Knopf
   * hat dafuer keinen Platz und schnitt mit Ellipse ab: „Weiter Board-Ziel verfehlt: For…".
   *
   * `ctaLabel` gab es die ganze Zeit. Es ist an 20 Eintraegen gesetzt und traegt genau das
   * Richtige — „Lineup pruefen", „Kapitaen waehlen", „Sponsor waehlen" —, wurde aber von KEINER
   * Anzeige gelesen. Dieselbe Fehlerklasse wie A1 und A3: die Rechnung war da, die Anzeige holte
   * sie nur nicht ab.
   *
   * Der Titel bleibt als letzter Rueckfall, damit nie ein leerer Knopf entsteht; welche
   * Eintraege ihn noch brauchen, haelt `tests/weiter-leiste-beschriftung.test.ts` fest.
   */
  const globalNextLabel =
    input.primaryInboxItem?.ctaLabel ?? input.primaryInboxItem?.title ?? input.gameFlowActionStep.label;
  const globalNextTitle = input.primaryInboxItem
    ? `${input.primaryInboxItem.title}: ${input.primaryInboxItem.description}`
    : input.gameFlowActionStep.status === "blocked"
      ? formatGameFlowBlockerList(
          input.matchdayArenaBlockerSummary.reasons.length > 0
            ? input.matchdayArenaBlockerSummary.reasons
            : input.gameFlowActionStep.blockers,
        ) || "Leertaste: zum blockierten Schritt springen"
      : globalNextDisabled
        ? "Aktion läuft gerade."
        : input.gameFlowActionStep.status === "optional" &&
            (input.gameFlowActionStep.stepId === "matchday_facilities" ||
              input.gameFlowActionStep.stepId === "facilities" ||
              input.gameFlowActionStep.stepId === "facilities_after_transfers" ||
              input.gameFlowActionStep.stepId === "training_after_transfers")
          ? "Leertaste: optional prüfen oder überspringen"
          : input.transferWindowHint.open
          ? `Leertaste: Weiter · ${input.transferWindowHint.label}`
          : "Leertaste: Weiter";
  const globalNextStatusClass = input.primaryInboxItem
    ? input.primaryInboxItem.severity === "critical"
      ? "is-blocked"
      : input.primaryInboxItem.severity === "warning"
        ? "is-warning"
        : "is-ready"
    : getGameFlowStatusClass(input.gameFlowActionStep.status);

  return {
    globalNextDisabled,
    globalNextLabel,
    globalNextTitle,
    globalNextStatusClass,
  };
}

export type UpdateInboxItemStatusDeps = {
  readMeta: FoundationReadMeta;
  showReadOnlyNotice: () => void;
  gameState: GameState;
  setGameState: Dispatch<SetStateAction<GameState>>;
  activeSaveId: string;
  /**
   * Der Rueckgabewert wird bewusst NICHT festgelegt: die gelebte Fassung im Shell liefert den
   * gespeicherten `GameState` zurueck und nimmt ausserdem Optionen entgegen. Hier stand
   * `Promise<void>` — eine engere Zusage, als der Aufrufer einhaelt. Gebraucht wird nur, dass es
   * ein Promise ist, an das ein `catch` passt.
   */
  persistLocalGameStateImmediately: (nextGameState: GameState) => Promise<unknown>;
};

export function createUpdateInboxItemStatus(deps: UpdateInboxItemStatusDeps) {
  return (item: GameInboxItem, status: GameInboxItem["status"], mitStand?: (stand: GameState) => GameState) => {
    if (deps.readMeta.readOnly) {
      deps.showReadOnlyNotice();
      return;
    }

    const existingItems = deps.gameState.gameInboxItems ?? [];
    const hasStoredItem = existingItems.some((entry) => entry.itemId === item.itemId);
    const nextItems = hasStoredItem
      ? existingItems.map((entry) => (entry.itemId === item.itemId ? { ...entry, status } : entry))
      : [...existingItems, { ...item, status }];
    const mitMeldung = {
      ...deps.gameState,
      gameInboxItems: nextItems,
    };
    const nextGameState = mitStand ? mitStand(mitMeldung) : mitMeldung;

    deps.setGameState(nextGameState);
    if (deps.readMeta.source !== "prisma" && !deps.readMeta.readOnly && deps.activeSaveId !== "loading-save") {
      void deps.persistLocalGameStateImmediately(nextGameState).catch((error) => {
        console.error(error);
      });
    }
  };
}

/*
 * HIER STANDEN `TriggerGlobalNextDeps` UND `createTriggerGlobalNext` — ENTFERNT.
 *
 * Nicht weil sie doppelt waren, sondern weil sie VERALTET waren. Die gelebte Fassung in
 * `use-foundation-shell-router-body-scope.tsx` ist der hier geloeschten um drei Korrekturen
 * voraus, die dort ausfuehrlich begruendet stehen:
 *
 *   1. Sie fragte roh `status === "ready"` ab statt `canAdvanceMatchdayFromStep`. Ein Team mit
 *      gerissenen Board-Zielen (Status "warning") kam ueber diesen Weg nicht weiter.
 *   2. Sie rief `runCockpitMatchdayAdvance` direkt auf — ohne das Lebenszeichen beim Klick und
 *      ohne die Ablehnungsgruende, die `finishMatchdayAndAdvance` zusammentraegt.
 *   3. Sie wechselte danach nicht in den Saisonstand; der Arena-Knopf schon. Derselbe Abschluss
 *      liess einen also je nach angeklicktem Knopf woanders stehen.
 *
 * Dazu fehlten ihr `canJumpToArenaAfterLineupSave` (Online-Spiel: die Arena zeigt den Spieltag
 * ALLER Teams) und der Zweig fuer `finalize_transfers`.
 *
 * Sie zu verdrahten haette also nicht aufgeraeumt, sondern drei behobene Fehler wieder
 * eingeschleppt — und niemand haette es gemerkt, weil der Vertragstest die Datei nur als TEXT
 * liest. Genau das ist Befund A3 aus `docs/AUDIT-INGAME-2026-08-19.md`.
 *
 * Die beiden Funktionen oben sind dagegen wortgleich mit dem, was lief; sie sind jetzt
 * verdrahtet statt kopiert.
 */
