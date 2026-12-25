"use client";

/**
 * OVR und PPs der Abschluss-Karten: dieselben Server-Bewertungen wie die Kopfzeile, einmal oben bereitgestellt (statt durch Markt, Profil und
 * Postfach gereicht). Die Felder für die Stufenfarben (wie im Spielerprofil: Liga des Spielers, sonst die eigene) werden erst gerechnet, wenn
 * eine Karte wirklich steht.
 */
import { createContext, useContext, useMemo, type ReactNode } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bereichLigaFelder } from "@/lib/foundation/bereich-relativ";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { ligaFeldJeKader } from "@/lib/foundation/team-seite-modell";

type Bewertung = { ovrNormalized: number | null; ppsSeason: number | null };
type Quelle = { gameState: GameState; teamId: string | null; ratingsById: ReadonlyMap<string, Bewertung> };

const Kontext = createContext<Quelle | null>(null);

export function AbschlussBewertungenProvider({ children, gameState, teamId, ratingsById }: Quelle & { children: ReactNode }) {
  const wert = useMemo(() => ({ gameState, teamId, ratingsById }), [gameState, teamId, ratingsById]);
  return <Kontext.Provider value={wert}>{children}</Kontext.Provider>;
}

export function useAbschlussBewertung(playerId: string) {
  const quelle = useContext(Kontext);
  return useMemo(() => {
    const eigene = quelle?.ratingsById.get(playerId);
    const bezug = quelle ? (quelle.gameState.rosters.find((r) => r.playerId === playerId)?.teamId ?? quelle.teamId ?? "") : "";
    const feld = (lies: (b: Bewertung) => number | null) =>
      quelle
        ? ligaFeldJeKader(quelle.gameState, bezug, (id) => {
            const b = quelle.ratingsById.get(id);
            return b ? lies(b) : null;
          })
        : [];
    const skala = quelle ? staerkeSkalaFuer(quelle.gameState) : null;
    return {
      bereichFelder: quelle ? bereichLigaFelder(quelle.gameState, bezug) : null,
      ovr: eigene?.ovrNormalized ?? null,
      ovrFeld: feld((b) => b.ovrNormalized),
      pp: eigene?.ppsSeason ?? null,
      ppFeld: feld((b) => b.ppsSeason),
      staerkeFeld: quelle && skala ? ligaFeldJeKader(quelle.gameState, bezug, (id) => skala.jeSpieler.get(id)) : [],
    };
  }, [quelle, playerId]);
}
