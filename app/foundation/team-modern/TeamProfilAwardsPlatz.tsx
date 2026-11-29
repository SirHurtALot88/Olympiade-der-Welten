"use client";

/**
 * RASTERPLATZ FUER MEDAILLEN, MEDAILLENSPIEGEL UND DIE LANGE TEAM-HISTORIE (29.11.).
 *
 * Diese Teile baut ein anderer Auftrag (Branch claude/awards-historie-bau-29-11, Entscheidung 14 vom 24.11.): Medaillen in Gold,
 * Silber, Bronze, Medaillenspiegel, Plaetze 1/2/3/Top 5/Top 10, Markt-, Kassen- und Vermoegensverlauf, Punkte je Saison, getrennt nach
 * Ligen. Die Team-Seite reserviert dafuer nur diesen Platz; der andere Auftrag ersetzt den Inhalt dieser Datei, ohne `TeamProfil.tsx`
 * anzufassen. Bis dahin steht hier ein leerer, unsichtbarer Rahmen mit festem Platz im Raster.
 */
import type { GameState } from "@/lib/data/olyDataTypes";

export default function TeamProfilAwardsPlatz({ teamId }: { teamId: string; gameState: GameState }) {
  return <div className="tsp-awards" data-testid="team-profil-awards-platz" data-team-id={teamId} aria-hidden="true" />;
}
