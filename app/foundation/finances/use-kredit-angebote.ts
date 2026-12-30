"use client";

import { useEffect, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { LoanOffer } from "@/lib/finance/loan-service";

/** Die Angebote vom Server (voller Spielstand). Solange sie laden, bleibt der Knopf gesperrt; ohne Antwort rechnet der Browser selbst. */
export function useServerAngebote(saveId: string | undefined, teamId: string, betrag: number, laufzeit: number, gameState: GameState) {
  const schluessel = saveId ? `${saveId}|${teamId}|${betrag}|${laufzeit}` : "";
  const [stand, setStand] = useState<{ schluessel: string; gameState: GameState; liste: LoanOffer[] | null } | null>(null);
  useEffect(() => {
    if (!saveId) return;
    const abbruch = new AbortController();
    const fertig = (liste: LoanOffer[] | null) => setStand({ schluessel, gameState, liste });
    fetch(`/api/finance/loan/offers?${new URLSearchParams({ saveId, teamId, betrag: String(betrag), laufzeit: String(laufzeit) })}`, { signal: abbruch.signal })
      .then((antwort) => antwort.json())
      .then((daten: { ok?: boolean; angebote?: LoanOffer[] }) => fertig(daten.ok ? (daten.angebote ?? null) : null))
      .catch(() => {
        if (!abbruch.signal.aborted) fertig(null);
      });
    return () => abbruch.abort();
  }, [schluessel, saveId, teamId, betrag, laufzeit, gameState]);
  const aktuell = stand != null && stand.schluessel === schluessel && stand.gameState === gameState;
  return { liste: aktuell ? stand.liste : null, laedt: !!saveId && !aktuell };
}
