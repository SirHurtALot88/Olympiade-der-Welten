import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamApronSalaryBase, resolveSeasonApronLinesForTeam } from "@/lib/season/apron-service";

/**
 * APRON-BALKEN des Verhandlungstischs (Mockup „Verlängerung“: „Apron · Gehaltssumme gegen Liga-Median“). Reines Lesen: Basis und Linien
 * kommen aus denselben Funktionen wie die Abrechnung am Saisonende (`getTeamApronSalaryBase`, `resolveSeasonApronLinesForTeam`,
 * Liga-Split beachtet) — gezeigt = gebucht, nichts wird hier gerechnet außer der Zone (dieselben Grenzen wie `apronLevyForSalary`:
 * bis einschließlich Linie 1 keine Abgabe).
 */
export type ApronAnzeige = {
  basis: number;
  linie1: number;
  linie2: number;
  zone: "unter" | "eins" | "zwei";
};

export function apronAnzeige(gameState: GameState, teamId: string): ApronAnzeige | null {
  if (!teamId) return null;
  const basis = getTeamApronSalaryBase(gameState, teamId);
  const linien = resolveSeasonApronLinesForTeam(gameState, teamId);
  if (![basis, linien.line1, linien.line2].every((x) => Number.isFinite(x)) || linien.line1 <= 0) return null;
  return {
    basis,
    linie1: linien.line1,
    linie2: linien.line2,
    zone: basis <= linien.line1 ? "unter" : basis <= linien.line2 ? "eins" : "zwei",
  };
}

export const APRON_ZONE_TEXT: Record<ApronAnzeige["zone"], string> = {
  unter: "unter 1st Apron",
  eins: "über 1st Apron · Abgabe",
  zwei: "über 2nd Apron · hohe Abgabe",
};
