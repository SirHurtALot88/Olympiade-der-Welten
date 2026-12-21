"use client";

/**
 * KACHEL „VORSTAND“ in den Finanzen (Chris, 21.12.): Vertrauen des Vorstands und die Freigabe in Prozent stehen bei den Kassenzahlen, nicht
 * nur im Office und in den Budgets. Maus darüber zeigt den kleinen Verlauf (Vorsaison bis jetzt) und die Stufenleiter.
 *
 * Nur Anzeige. Die Zahlen kommen aus derselben Stelle wie das Budget (`VorstandBudgetStand`: Vertrauen, wirksame Quote, Stufe) und aus der
 * Stufentabelle dieses Spielstands (`vorstandStufenFuer`). Einen gespeicherten Vertrauensverlauf über die Spieltage gibt es im Spielstand nicht;
 * gezeigt wird deshalb, was da ist: das Vertrauen am Ende der Vorsaison und das von heute.
 */
import type { CSSProperties } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { VORSTAND_STUFE_NAME, vorstandStufenFuer, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";

const de1 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Verlauf({ vorsaison, jetzt, grenzen }: { vorsaison: number | null; jetzt: number; grenzen: number[] }) {
  const B = 220;
  const H = 74;
  const y = (v: number) => H - 6 - (Math.max(0, Math.min(10, v)) / 10) * (H - 12);
  const punkte = vorsaison != null ? [{ x: 34, v: vorsaison, t: "Vorsaison" }, { x: B - 34, v: jetzt, t: "jetzt" }] : [{ x: B / 2, v: jetzt, t: "jetzt" }];
  return (
    <svg className="fin-vst-verlauf" viewBox={`0 0 ${B} ${H + 14}`} role="img" aria-label={vorsaison != null ? `Vertrauen: Vorsaison ${de1(vorsaison)}, jetzt ${de1(jetzt)}` : `Vertrauen jetzt ${de1(jetzt)}`}>
      {grenzen.map((g) => (
        <g key={g}>
          <line x1="0" x2={B} y1={y(g)} y2={y(g)} stroke="rgba(244,230,196,.16)" strokeDasharray="3 4" />
          <text x={B - 1} y={y(g) - 2} textAnchor="end" fontSize="8" fill="rgba(244,230,196,.5)">{de1(g)}</text>
        </g>
      ))}
      {punkte.length > 1 ? <polyline points={punkte.map((p) => `${p.x},${y(p.v)}`).join(" ")} fill="none" stroke="#F2A03D" strokeWidth="2" /> : null}
      {punkte.map((p) => (
        <g key={p.t}>
          <circle cx={p.x} cy={y(p.v)} r="3.6" fill="#F2A03D" />
          <text x={p.x} y={y(p.v) - 7} textAnchor="middle" fontSize="10" fontWeight="700" fill="#f4e6c4">{de1(p.v)}</text>
          <text x={p.x} y={H + 10} textAnchor="middle" fontSize="8.5" fill="rgba(244,230,196,.6)">{p.t}</text>
        </g>
      ))}
    </svg>
  );
}

export function VorstandKachel({ stand, gameState, teamId }: { stand: VorstandBudgetStand; gameState: GameState; teamId: string }) {
  const vertrauen = stand.vertrauen;
  const prozent = Math.round((stand.gedeckelt ? stand.wirksamerAnteil : 1) * 100);
  const stufen = vorstandStufenFuer(gameState);
  const vorsaison = gameState.seasonState.previousSeasonBoardConfidence?.[teamId]?.value ?? null;
  const grenzen = stufen.map((s) => s.abVertrauen).filter((g) => Number.isFinite(g));
  const hover =
    vertrauen == null ? null : (
      <div className="fin-vst-hk">
        <div className="bc-hk__kopf">
          <b>Vorstand</b>
          <span>Vertrauen {de1(vertrauen)} von 10</span>
        </div>
        <Verlauf vorsaison={vorsaison} jetzt={vertrauen} grenzen={grenzen} />
        {vorsaison == null ? <div className="fin-vst-note">Erste Saison: ein Verlauf entsteht mit den Saisons.</div> : null}
        <div className="bc-hk__kopf" style={{ marginTop: 6 }}>
          <b>Freigabe nach Vertrauen</b>
        </div>
        {stufen.map((s) => {
          const aktuell = s.stufe === stand.stufe;
          return (
            <div key={s.stufe} className={`fin-vst-stufe${aktuell ? " is-jetzt" : ""}`}>
              <span>{Number.isFinite(s.abVertrauen) ? `ab ${de1(s.abVertrauen)}` : "darunter"}</span>
              <span>{VORSTAND_STUFE_NAME[s.stufe]}</span>
              <b className="bc-t">{Math.round(s.anteil * 100)} %</b>
            </div>
          );
        })}
      </div>
    );
  return (
    <HoverKarte<HTMLDivElement> inhalt={hover} ausrichtung="mitte" breite={250}>
      {(h) => (
        <div {...h} tabIndex={0} className="fin-vst" data-testid="fin-vorstand-kachel" style={{ "--n": 1 } as CSSProperties}>
          <small>Vorstand</small>
          <strong className="bc-t">
            {vertrauen == null ? "—" : de1(vertrauen)}
            <span> Vertrauen</span>
          </strong>
          <small className="fin-vst-frei">Freigabe {prozent} %</small>
        </div>
      )}
    </HoverKarte>
  );
}
