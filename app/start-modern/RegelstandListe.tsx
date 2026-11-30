"use client";

import type { Regelstand } from "@/lib/game/neues-spiel-regelstand";

/**
 * REGELSTAND (Mockup "Regelstand dieses Spiels"): je Gruppe eine Zeile, die Punkte mit " · " getrennt. Die Daten kommen aus
 * `previewNewGameSetup(...).regelstand` (`lib/game/neues-spiel-regelstand.ts`), nichts ist hier fest eingetragen.
 */
export function RegelstandListe({ regelstand, kompakt = false }: { regelstand: Regelstand | null; kompakt?: boolean }) {
  if (!regelstand) {
    return <p className="sm-leise sm-klein-text">Der Regelstand wird gelesen …</p>;
  }
  return (
    <div className={`sm-regeln${kompakt ? " sm-regeln-kompakt" : ""}`} data-testid="neues-spiel-regelstand">
      {regelstand.gruppen.map((g) => (
        <div key={g.titel}>
          <b>{g.titel}</b>
          <span>{g.punkte.join(" · ")}</span>
        </div>
      ))}
    </div>
  );
}
