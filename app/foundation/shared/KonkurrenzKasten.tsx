"use client";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { Konkurrenz } from "@/lib/market/konkurrenz";
import { konkurrenzAngebot, konkurrenzSatz } from "@/lib/market/konkurrenz";
import { pronomen, type Pronomen, type SpielerGeschlechtQuelle } from "@/lib/text/pronomen";

import "./konkurrenz.css";

/** KONKURRENZ (22.12.): wer sonst an ihm dran ist, plus was der Spieler bzw. sein Berater dazu sagt. Zeigt nichts, wenn niemand dran ist. */
export function KonkurrenzKasten({ konkurrenz, pr, testid = "konkurrenz" }: { konkurrenz: Konkurrenz | null; pr: Pronomen; testid?: string }) {
  if (!konkurrenz) return null;
  const zitat =
    konkurrenz.andereVorn === true ? "„Da liegt gerade etwas Besseres auf dem Tisch.“" : konkurrenz.andereVorn === false ? "„Euer Angebot sieht gut aus, aber andere reden mit.“" : "„Wir sprechen nicht nur mit euch.“";
  return (
    <div className="knk" data-testid={testid}>
      <strong>{konkurrenzSatz(konkurrenz, pr)}</strong>
      <span>
        {zitat} <small>sagt {pr.sein()} Berater</small>
      </span>
      {konkurrenz.tendenz ? <span className={konkurrenz.andereVorn ? "knk-hoch" : "knk-vorn"}>{konkurrenz.tendenz}</span> : null}
    </div>
  );
}

/** Beim Angebot an einen anderen Klub: wer bietet sonst noch dem Klub? */
export function KonkurrenzBeimAngebot({ gameState, teamId, playerId, geschlecht }: { gameState: GameState; teamId: string | null | undefined; playerId: string; geschlecht: SpielerGeschlechtQuelle }) {
  const verkaeufer = gameState.rosters.find((r) => r.playerId === playerId)?.teamId;
  if (!teamId || !verkaeufer || verkaeufer === teamId) return null;
  return <KonkurrenzKasten konkurrenz={konkurrenzAngebot(gameState, teamId, playerId, verkaeufer)} pr={pronomen(geschlecht)} testid="konkurrenz-angebot" />;
}
