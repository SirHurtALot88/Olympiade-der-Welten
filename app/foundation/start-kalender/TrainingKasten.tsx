"use client";

/**
 * „Training“ (02.01.): wer in dieser Saison am meisten dazulernt und wer überlastet ist. Die Zahl ist die Spalte „Gesamt“ der
 * Trainingsseite (`trainingsZuwachsVon`), keine eigene Rechnung.
 */
import { useMemo } from "react";

import { Bild } from "@/app/foundation/start-kalender/teile";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueTrainingsZielKontext, bestimmeAusfallSpielerFuerSpieltag } from "@/lib/training/spieltag-training";
import { belastungNachTraining, istUeberlastet, trainingsZuwachsVon } from "@/lib/training/training-modern-modell";

const vz = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;

export default function TrainingKasten(props: {
  gameState: GameState;
  teamId: string;
  spielerBild: (playerId: string) => { src: string | null; kuerzel: string };
  onSpieler: (playerId: string) => void;
  onOeffnen: () => void;
}) {
  const { gameState, teamId } = props;
  const zeilen = useMemo(() => {
    const matchdayId = gameState.matchdayState?.matchdayId ?? null;
    const ausfall = matchdayId ? bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId) : new Set<string>();
    const kontext = baueTrainingsZielKontext(gameState, matchdayId, ausfall);
    const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
    return gameState.rosters
      .filter((r) => r.teamId === teamId)
      .flatMap((r) => {
        const player = spieler.get(r.playerId);
        if (!player) return [];
        const modus = player.trainingMode ?? "mittel";
        const { toepfe } = trainingsZuwachsVon(gameState, player, kontext, modus);
        return [{ id: player.id, name: player.name, gesamt: Math.round(toepfe.gesamt * 100) / 100, fatigue: player.fatigue ?? 0, modus, verletzt: ausfall.has(player.id) }];
      });
  }, [gameState, teamId]);
  const beste = [...zeilen].sort((a, b) => b.gesamt - a.gesamt).slice(0, 5);
  const hoechste = Math.max(1, ...beste.map((z) => z.gesamt));
  const ueberlastet = zeilen.filter((z) => !z.verletzt && istUeberlastet(z.fatigue)).sort((a, b) => b.fatigue - a.fatigue);

  return (
    <section className="skal-tafel skal-training" data-testid="start-training" aria-label="Training">
      <header>
        <h2>Training</h2>
        <small>Attributpunkte bis Saisonende, wie auf der Trainingsseite</small>
        <button type="button" className="skal-mehr" onClick={props.onOeffnen}>
          Training ›
        </button>
      </header>
      <div className="skal-trainingfeld">
        <ul className="skal-lerner">
          {beste.map((z) => (
            <li key={z.id}>
              <button type="button" onClick={() => props.onSpieler(z.id)} data-testid="start-training-zeile">
                <Bild {...props.spielerBild(z.id)} className="skal-kopf" />
                <b>{z.name}</b>
                <span className="skal-balken">
                  <i style={{ width: `${Math.max(0, (z.gesamt / hoechste) * 100)}%` }} />
                </span>
                <em className={z.gesamt < 0 ? "is-schlecht" : ""}>{vz(z.gesamt)}</em>
              </button>
            </li>
          ))}
        </ul>
        <div className="skal-ueberlast">
          <small>Überlastet</small>
          {ueberlastet.length === 0 ? (
            <p className="skal-still">Niemand.</p>
          ) : (
            ueberlastet.slice(0, 3).map((z) => (
              <button type="button" key={z.id} onClick={() => props.onSpieler(z.id)} data-testid="start-training-ueberlastet">
                <Bild {...props.spielerBild(z.id)} className="skal-kopf" />
                <span>
                  <b>{z.name}</b>
                  <span title="Belastung jetzt und nach dem nächsten Training">
                    {Math.round(z.fatigue)} → <em>{Math.round(belastungNachTraining(z.fatigue, z.modus))}</em>
                  </span>
                </span>
              </button>
            ))
          )}
          {ueberlastet.length > 3 ? <p className="skal-still">und {ueberlastet.length - 3} weitere</p> : null}
          <button type="button" className="skal-knopf" onClick={props.onOeffnen}>
            Plan ändern
          </button>
        </div>
      </div>
    </section>
  );
}
