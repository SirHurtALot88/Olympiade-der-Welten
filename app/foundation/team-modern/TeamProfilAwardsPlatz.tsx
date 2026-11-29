"use client";

/**
 * MEDAILLEN, MEDAILLENSPIEGEL UND MEDAILLEN JE DISZIPLIN IM TEAMPROFIL (29.11., Bau: docs/design/awards-historie-bau-29-11.md).
 * Fuellt den reservierten Rasterplatz der Team-Seite: ein Zaehlstreifen (Meisterschalen, Medaillen Liga 1 und Liga 2, Spieler-Awards) und ein Knopf,
 * der die volle Ansicht (Team und Spiegel, Disziplinen) in einem Blatt oeffnet. Die lange Team-Historie je Liga liegt in der Historie (Reiter Team-Historie).
 */
import { useState } from "react";

import { AwardEmblem, StufenZaehler } from "@/components/foundation/awards/AwardEmblem";
import TeamMedaillen from "@/components/foundation/awards/TeamMedaillen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueTeamMedaillen } from "@/lib/awards/awards-historie";

export default function TeamProfilAwardsPlatz({ teamId, gameState }: { teamId: string; gameState: GameState }) {
  const [offen, setOffen] = useState(false);
  const m = baueTeamMedaillen(gameState, teamId);
  const awards = m.spielerAwards.gold + m.spielerAwards.silber + m.spielerAwards.bronze;
  return (
    <div className="tsp-awards" data-testid="team-profil-awards-platz" data-team-id={teamId} style={{ display: "flex", alignItems: "center", gap: "0.9em", flexWrap: "wrap", marginTop: "0.6em" }}>
      <span title="Meisterschalen" style={{ display: "inline-flex", alignItems: "center", gap: "0.3em" }}>
        <AwardEmblem emblem="meister" stufe={1} label="Meisterschale" groesse={2.2} aus={m.meisterschalen.l1 + m.meisterschalen.l2 === 0} />
        <b>{m.meisterschalen.l1 + m.meisterschalen.l2}</b>
      </span>
      <span title="Disziplin-Medaillen Liga 1"><StufenZaehler gold={m.summe.l1.gold} silber={m.summe.l1.silber} bronze={m.summe.l1.bronze} klein /> L1</span>
      <span title="Disziplin-Medaillen Liga 2" style={{ color: "#8cc3e6" }}><StufenZaehler gold={m.summe.l2.gold} silber={m.summe.l2.silber} bronze={m.summe.l2.bronze} klein /> L2</span>
      <span title="Awards, die Spieler dieses Teams gewonnen haben" style={{ display: "inline-flex", alignItems: "center", gap: "0.3em" }}>
        <AwardEmblem emblem="mvp" stufe={1} label="Spieler-Awards" groesse={2.2} aus={awards === 0} />
        <b>{awards}</b>
      </span>
      <button type="button" className="tsm-link" onClick={() => setOffen(true)} data-testid="team-medaillen-oeffnen">Medaillen und Spiegel ›</button>
      {offen ? (
        <div role="dialog" aria-modal="true" aria-label="Medaillen" data-testid="team-medaillen-blatt" style={{ position: "fixed", inset: 0, zIndex: 900, background: "rgba(2,3,5,0.7)", display: "grid", placeItems: "center", padding: "2vh 2vw" }} onClick={() => setOffen(false)}>
          <div style={{ width: "min(96vw, 130em)", height: "92vh", background: "var(--bc-grund, #0b0d12)", border: "1px solid var(--bc-linie-2, #333)", borderRadius: "0.6em", padding: "0.8em", display: "flex", flexDirection: "column", minHeight: 0 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "flex-end", flex: "none" }}>
              <button type="button" onClick={() => setOffen(false)} aria-label="Schließen" className="tsm-link">Schließen ✕</button>
            </div>
            <TeamMedaillen gameState={gameState} teamId={teamId} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
