"use client";

/** Reiter Verträge (29.12.): Umschalter zwischen der Vertragsliste und dem Kader-Ausblick (nur eigenes Team). */
import { useState, type ComponentProps } from "react";

import KaderAusblick from "./KaderAusblick";
import TeamVertraege from "./TeamVertraege";
import "./kader-ausblick.css";

export default function TeamVertraegeAusblick({ onOpenMarkt, ...props }: ComponentProps<typeof TeamVertraege> & { onOpenMarkt?: () => void }) {
  const [ansicht, setAnsicht] = useState<"liste" | "ausblick">("liste");
  if (!props.eigenesTeam) return <TeamVertraege {...props} />;
  const umschalter = (
    <span className="kab-um" role="group" aria-label="Ansicht">
      {(["liste", "ausblick"] as const).map((a) => (
        <button key={a} type="button" aria-pressed={ansicht === a} onClick={() => setAnsicht(a)} data-testid={`team-vertraege-ansicht-${a}`}>
          {a === "liste" ? "Verträge" : "Ausblick"}
        </button>
      ))}
    </span>
  );
  if (ansicht === "ausblick") {
    return (
      <KaderAusblick
        gameState={props.gameState}
        team={props.team}
        zeilen={props.zeilen}
        umschalter={umschalter}
        statusVerlaengern={props.statusVerlaengern}
        statusVerkaufen={props.statusVerkaufen}
        onVerlaengern={props.onVerlaengern}
        onVerkaufen={props.onVerkaufen}
        onErsatz={onOpenMarkt}
        onOpenSpieler={props.onOpenSpieler}
      />
    );
  }
  return (
    <div className="kab">
      <div className="kab-leiste">
        {umschalter}
        <span>„Ausblick“ zeigt, wen ihr in den nächsten zwei Saisons verlieren könnt.</span>
      </div>
      <TeamVertraege {...props} />
    </div>
  );
}
