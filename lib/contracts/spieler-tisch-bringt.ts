/**
 * „WAS ER DIR BRINGT“ (Chris 2.1.): die kompakte Zusammenfassung am Spieler-Tisch. Reine Anzeige aus vorhandenen Rechenstellen.
 * Nur fuer Spieler des eigenen Kaders (der Tisch verlaengert nur sie), deshalb ohne Scouting-Nebel.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueTeamPpEinsaetze } from "@/lib/foundation/team-pp-einsaetze";
import { baueFormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";

export type TischBringt = {
  achsen: Array<{ kuerzel: "POW" | "SPE" | "MEN" | "SOC"; key: "pow" | "spe" | "men" | "soc"; wert: number; pp: number }>;
  einsaetze: number;
  /** Seine drei staerksten Disziplinen mit Rang im eigenen Kader (1 = bester). */
  top: Array<{ name: string; wert: number; platz: number }>;
  /** In wie vielen Disziplinen er zu den besten sechs im Kader gehoert (die zaehlen zur Kaderstaerke). */
  besteSechs: number;
  disziplinen: number;
  alter: number | null;
  form: string | null;
};

const ACHSEN = [
  ["POW", "pow"],
  ["SPE", "spe"],
  ["MEN", "men"],
  ["SOC", "soc"],
] as const;

export function tischBringt(gameState: GameState, teamId: string, playerId: string): TischBringt | null {
  const spieler = gameState.players.find((p) => p.id === playerId);
  if (!spieler) return null;
  const kader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const kameraden = gameState.players.filter((p) => kader.has(p.id) && p.id !== playerId);
  const pp = baueTeamPpEinsaetze(gameState, teamId).get(playerId);
  const alle = gameState.disciplines.flatMap((d) => {
    const wert = spieler.disciplineRatings?.[d.id];
    if (typeof wert !== "number") return [];
    const platz = 1 + kameraden.filter((p) => (p.disciplineRatings?.[d.id] ?? 0) > wert).length;
    return [{ name: d.name, wert: Math.round(wert), roh: wert, platz }];
  });
  const form = baueFormMoralAnzeige(gameState, playerId);
  return {
    achsen: ACHSEN.map(([kuerzel, key]) => ({ kuerzel, key, wert: Math.round(spieler.coreStats?.[key] ?? 0), pp: pp?.achsen[key] ?? 0 })),
    einsaetze: pp?.einsaetze ?? 0,
    top: [...alle].sort((a, b) => b.roh - a.roh || a.name.localeCompare(b.name, "de")).slice(0, 3).map(({ name, wert, platz }) => ({ name, wert, platz })),
    besteSechs: alle.filter((d) => d.platz <= 6).length,
    disziplinen: alle.length,
    alter: alterVonSpieler(gameState, playerId),
    form: form.formVerfuegbar ? form.formWort : null,
  };
}
