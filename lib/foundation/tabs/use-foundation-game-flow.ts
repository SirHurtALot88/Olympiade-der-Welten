import { useEffect, useMemo, useRef, useState } from "react";

import { markiereRoteBriefe } from "@/lib/foundation/inbox-rot";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildGameFlowState } from "@/lib/foundation/game-flow-controller";
import { buildGameInboxItems } from "@/lib/foundation/game-inbox-service";

/**
 * Ansichten, die die Postfach-Meldungen SOFORT im selben Bild brauchen (ihre Seite zeigt sie). Alle anderen rechnen sie nach dem Bild
 * (02.01., „Weiter“ sagt auf jeder Seite dasselbe): dieselbe Liste, nur etwas später.
 */
export function shouldBuildFoundationGameFlow(activeView: string, homeV2Tab?: string): boolean {
  return (
    activeView === "homeV2" ||
    activeView === "inboxV2" ||
    activeView === "inbox" ||
    activeView === "cockpit" ||
    (activeView === "homeV2" && homeV2Tab === "office")
  );
}

export function useFoundationGameFlowState(input: {
  enabled: boolean;
  gameState: GameState;
  activeTeamId: string | null;
}) {
  return useMemo(() => {
    if (!input.enabled) {
      return null;
    }
    return buildGameFlowState({ gameState: input.gameState, activeTeamId: input.activeTeamId });
  }, [input.activeTeamId, input.enabled, input.gameState]);
}

type InboxEingabe = {
  gameState: GameState;
  saveId: string;
  activeTeamId: string | null;
  activeOwnerId: string;
  hostMode: boolean;
  gameFlowState: ReturnType<typeof buildGameFlowState>;
};

const gleicheEingabe = (a: InboxEingabe, b: InboxEingabe) =>
  a.gameState === b.gameState &&
  a.saveId === b.saveId &&
  a.activeTeamId === b.activeTeamId &&
  a.activeOwnerId === b.activeOwnerId &&
  a.hostMode === b.hostMode &&
  a.gameFlowState === b.gameFlowState;

const baueMeldungen = (e: InboxEingabe) => markiereRoteBriefe(buildGameInboxItems(e), e.gameState);

/**
 * Die Meldungen gelten auf JEDER Seite (02.01.): „Weiter“ und die Postfach-Zahl lasen sie nur auf Start, Postfach und Cockpit.
 * Der Aufbau kostet einige hundert Millisekunden, deshalb:
 *  - gemerkt je Spielstand: ein Seitenwechsel rechnet nichts neu;
 *  - `sofort` (Seiten, die die Meldungen selbst zeigen): im selben Bild;
 *  - sonst nach dem Bild; bis dahin gilt die letzte Liste desselben Spielstands und Teams.
 */
export function useFoundationGameInboxItems(input: {
  sofort: boolean;
  gameState: GameState;
  saveId: string;
  activeTeamId: string | null;
  activeOwnerId: string;
  hostMode: boolean;
  gameFlowState: ReturnType<typeof buildGameFlowState>;
}) {
  const eingabe = useMemo<InboxEingabe>(
    () => ({
      gameState: input.gameState,
      saveId: input.saveId,
      activeTeamId: input.activeTeamId,
      activeOwnerId: input.activeOwnerId,
      hostMode: input.hostMode,
      gameFlowState: input.gameFlowState,
    }),
    [input.activeOwnerId, input.activeTeamId, input.gameFlowState, input.gameState, input.hostMode, input.saveId],
  );
  const merker = useRef<{ eingabe: InboxEingabe; items: ReturnType<typeof baueMeldungen> } | null>(null);
  const [nachgerechnet, setNachgerechnet] = useState(0);

  const items = useMemo(() => {
    const alt = merker.current;
    if (alt && gleicheEingabe(alt.eingabe, eingabe)) return alt.items;
    if (input.sofort) {
      merker.current = { eingabe, items: baueMeldungen(eingabe) };
      return merker.current.items;
    }
    return alt && alt.eingabe.saveId === eingabe.saveId && alt.eingabe.activeTeamId === eingabe.activeTeamId ? alt.items : LEERE_MELDUNGEN;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `nachgerechnet` holt die im Hintergrund gebaute Liste ab
  }, [eingabe, input.sofort, nachgerechnet]);

  useEffect(() => {
    if (merker.current && gleicheEingabe(merker.current.eingabe, eingabe)) return;
    // Erst das Bild der Seite, dann rechnen (rAF + Timeout statt direkt im Effekt).
    let timer = 0;
    const bild = window.requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        merker.current = { eingabe, items: baueMeldungen(eingabe) };
        setNachgerechnet((n) => n + 1);
      }, 0);
    });
    return () => {
      window.cancelAnimationFrame(bild);
      window.clearTimeout(timer);
    };
  }, [eingabe]);

  return items;
}

const LEERE_MELDUNGEN: ReturnType<typeof baueMeldungen> = [];
