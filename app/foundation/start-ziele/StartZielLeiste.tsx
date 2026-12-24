"use client";

/**
 * START-LEISTE (22.12., `docs/regeln/start-ziele.md`): zeigt auf dem Weg zum Draft den Auftrag des Vorstands und, solange noch nicht
 * gedraftet wird, an welcher Stelle der Reihenfolge man steht: Geld in der Liga, Vorstand, Sponsor, Scouting, Draft bzw. mit
 * `sponsorNachDraft` (24.12.) Geld in der Liga, Vorstand, Scouting, Draft, Sponsor. Nur Anzeige.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import LigaGeldKnopf from "@/app/foundation/liga-geld/LigaGeldDialog";
import { startSchritteStand, startZielText } from "@/lib/board/start-schritte";

import "./start-ziele.css";

export type StartSchrittId = "geld" | "vorstand" | "sponsor" | "scouting" | "draft";

const SCHRITTE: Array<[StartSchrittId, string]> = [
  ["geld", "Geld in der Liga"],
  ["vorstand", "Vorstand"],
  ["sponsor", "Sponsor"],
  ["scouting", "Scouting"],
  ["draft", "Draft"],
];

const SCHRITTE_SPONSOR_NACH_DRAFT: Array<[StartSchrittId, string]> = [
  ...SCHRITTE.filter(([id]) => id !== "sponsor"),
  ["sponsor", "Sponsor"],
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
      {ziel.dazu ? <b data-testid="start-ziel-dazu">{ziel.dazu}</b> : null}
    </span>
  );
}

export function StartSchrittKette({
  aktiv,
  fertig,
  sponsorNachDraft = false,
}: {
  aktiv: StartSchrittId;
  fertig: Partial<Record<StartSchrittId, boolean>>;
  sponsorNachDraft?: boolean;
}) {
  return (
    <ol className="stz-kette" aria-label="Reihenfolge zum Saisonstart">
      {(sponsorNachDraft ? SCHRITTE_SPONSOR_NACH_DRAFT : SCHRITTE).map(([id, name], index) => (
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
  ohneGeldKnopf = false,
}: {
  gameState: GameState;
  teamId: string | null | undefined;
  aktiv: StartSchrittId;
  weiter?: { label: string; onClick: () => void } | null;
  /** 23.12.: bei welchen anderen eigenen Teams noch eine Unterschrift fehlt. */
  offenText?: string | null;
  /** 24.12.: die Sponsorenseite hat den Knopf „Geld in der Liga“ schon in ihrem Kopf. */
  ohneGeldKnopf?: boolean;
}) {
  const stand = startSchritteStand(gameState, teamId);
  if (!stand || !startZielText(gameState, teamId)) return null;
  const fertig = {
    // Ab dem Vorstand ist der Überblick abgehakt; er bleibt über den Knopf erreichbar.
    geld: aktiv !== "geld",
    vorstand: !stand.vorstandOffen,
    sponsor: !stand.sponsorNachDraft && !stand.sponsorOffen,
  };
  return (
    <div className="stz-leiste" role="note" data-testid="start-ziel-leiste">
      <StartSchrittKette aktiv={aktiv} fertig={fertig} sponsorNachDraft={stand.sponsorNachDraft} />
      <StartZielZeile gameState={gameState} teamId={teamId} />
      {offenText ? <span className="stz-offen" data-testid="start-ziel-offen">{offenText}</span> : null}
      {!ohneGeldKnopf && (aktiv === "vorstand" || aktiv === "scouting") ? <LigaGeldKnopf gameState={gameState} teamId={teamId!} /> : null}
      {weiter ? (
        <button type="button" className="stz-weiter" onClick={weiter.onClick} data-testid="start-ziel-weiter">
          {weiter.label} →
        </button>
      ) : null}
    </div>
  );
}
