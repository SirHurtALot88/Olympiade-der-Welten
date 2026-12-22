"use client";

import { useMemo } from "react";

import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { fasseAwardsZusammen, type AwardsReiterModell } from "@/lib/foundation/spielerprofil-awards-modell";
import { pronomen } from "@/lib/text/pronomen";
import { ProfilKopf } from "./gemeinsam/ProfilKopf";
import { AwardTabelle } from "./awards/AwardTabelle";
import { awardsKacheln } from "./awards/kacheln";
import { RekordTafel, RennenTafel, VitrineTafel } from "./awards/RechteTafeln";
import { useAwardsReiter } from "./awards/use-awards-reiter";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import "./awards/awards.css";

/**
 * Reiter „Awards“ (Mockup `public/mockups/profilseiten-22-12/awards.html`): Award für Award je Saison mit Zwischenstand der laufenden,
 * „Im Rennen“, Vitrine, Rekorde. Die Rechnung liegt React-frei in `lib/foundation/spielerprofil-awards-modell.ts` und läuft auf dem
 * Server, erst beim Öffnen des Reiters. Reine Anzeige.
 */
export function TabAchievements({
  data,
  modell,
  vorgabe,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  /** Fertiges Modell statt Abruf (Tests). */
  vorgabe?: AwardsReiterModell | null;
}) {
  const kontext = useFoundationStateOptional();
  const gameState = kontext?.gameState ?? modell.gameState;
  const { modell: awards, fehler } = useAwardsReiter(data.playerId, vorgabe);
  const zusammenfassung = useMemo(() => (awards ? fasseAwardsZusammen(awards) : null), [awards]);
  const wie = pronomen(data.gender);

  if (!awards || !zusammenfassung) {
    return (
      <div className="spa" data-testid="spielerprofil-tab-achievements">
        <ProfilKopf data={data} modell={modell} kacheln={[]} />
        <div className="spa-laden" role="status">
          {fehler ? "Die Awards konnten nicht geladen werden." : "Awards werden gerechnet …"}
        </div>
      </div>
    );
  }
  const hover = { modell: awards, spielerName: data.name, alter: modell.alter };
  return (
    <div className="spa" data-testid="spielerprofil-tab-achievements">
      <ProfilKopf data={data} modell={modell} kacheln={awardsKacheln(awards, zusammenfassung, wie)} />
      <div className="spa-haupt">
        <AwardTabelle kontext={hover} zusammenfassung={zusammenfassung} gameState={gameState} />
        <div className="spa-rechts">
          <RennenTafel kontext={hover} zusammenfassung={zusammenfassung} />
          <VitrineTafel modell={awards} pronomen={wie} />
          <RekordTafel modell={awards} zusammenfassung={zusammenfassung} pronomen={wie} />
        </div>
      </div>
    </div>
  );
}
