import type { TeamKachelKurz, TeamReiterId } from "./TeamKopf";

/**
 * Kurzwerte der Reiter ohne Doppelungen (PM-Sichtung 22.12.): beim eigenen Team steht der Rang schon in Zeile 1, und die Zahlen des
 * offenen Reiters stehen in Zeile 2. Die übrigen Reiter behalten ihren Kurzwert als Vorschau.
 */
export function ohneDoppelte(
  kurz: Partial<Record<TeamReiterId, TeamKachelKurz>>,
  aktiv: TeamReiterId,
  eigenesTeam: boolean,
): Partial<Record<TeamReiterId, TeamKachelKurz>> {
  const weg = new Set<TeamReiterId>([aktiv]);
  if (eigenesTeam) {
    weg.add("profile");
    weg.add("liga");
    // Der Kader-Reiter nennt oben auch Verletzte, auslaufende Verträge und den Kapitän.
    if (aktiv === "roster") {
      weg.add("depth");
      weg.add("contracts");
      weg.add("kapitaen");
    }
  }
  return Object.fromEntries(Object.entries(kurz).filter(([id]) => !weg.has(id as TeamReiterId)));
}
