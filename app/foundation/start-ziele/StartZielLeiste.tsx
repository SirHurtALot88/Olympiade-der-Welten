"use client";

/**
 * START-LEISTE (22.12., `docs/regeln/start-ziele.md`): zeigt auf dem Weg zum Draft den Auftrag des Vorstands und, solange noch nicht
 * gedraftet wird, an welcher Stelle der Reihenfolge Vorstand, Sponsor, Scouting, Draft man steht. Nur Anzeige.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { startSchritteStand, startZielText } from "@/lib/board/start-schritte";

import "./start-ziele.css";

export type StartSchrittId = "vorstand" | "sponsor" | "scouting" | "draft";

const SCHRITTE: Array<[StartSchrittId, string]> = [
  ["vorstand", "Vorstand"],
  ["sponsor", "Sponsor"],
  ["scouting", "Scouting"],
  ["draft", "Draft"],
];

/** Die zwei Ziele als kurze Zeile; rendert nichts, wenn die Regel nicht gilt. */
export function StartZielZeile({ gameState, teamId }: { gameState: GameState; teamId: string | null | undefined }) {
  const ziel = startZielText(gameState, teamId);
  if (!ziel) return null;
  return (
    <span className="stz-zeile" data-testid="start-ziel-zeile">
      <span className="stz-label">Ziele vom Vorstand</span>
      <b>{ziel.rang}</b>
      <b className={`stz-bereich ${ziel.bereichKey}`}>{ziel.bereich}</b>
    </span>
  );
}

export function StartSchrittKette({ aktiv, fertig }: { aktiv: StartSchrittId; fertig: Partial<Record<StartSchrittId, boolean>> }) {
  return (
    <ol className="stz-kette" aria-label="Reihenfolge zum Saisonstart">
      {SCHRITTE.map(([id, name], index) => (
        <li key={id} className={`${id === aktiv ? "an" : ""}${fertig[id] ? " fertig" : ""}`} aria-current={id === aktiv ? "step" : undefined}>
          <span className="nr">{fertig[id] ? "✓" : index + 1}</span>
          {name}
        </li>
      ))}
    </ol>
  );
}

/** Leiste ueber Budget-Gespraech, Sponsorenseite und Suchprofilen: Kette, Ziele und (wenn gegeben) der Knopf zum naechsten Schritt. */
export default function StartZielLeiste({
  gameState,
  teamId,
  aktiv,
  weiter,
  offenText,
}: {
  gameState: GameState;
  teamId: string | null | undefined;
  aktiv: StartSchrittId;
  weiter?: { label: string; onClick: () => void } | null;
  /** 23.12.: bei welchen anderen eigenen Teams noch eine Unterschrift fehlt. */
  offenText?: string | null;
}) {
  const stand = startSchritteStand(gameState, teamId);
  if (!stand || !startZielText(gameState, teamId)) return null;
  const fertig = {
    vorstand: !stand.vorstandOffen,
    sponsor: !stand.sponsorOffen,
  };
  return (
    <div className="stz-leiste" role="note" data-testid="start-ziel-leiste">
      <StartSchrittKette aktiv={aktiv} fertig={fertig} />
      <StartZielZeile gameState={gameState} teamId={teamId} />
      {offenText ? <span className="stz-offen" data-testid="start-ziel-offen">{offenText}</span> : null}
      {weiter ? (
        <button type="button" className="stz-weiter" onClick={weiter.onClick} data-testid="start-ziel-weiter">
          {weiter.label} →
        </button>
      ) : null}
    </div>
  );
}
