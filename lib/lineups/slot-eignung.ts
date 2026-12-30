/**
 * ROHE EIGNUNG + SLOT-BONUS eines Spielers in einer Rolle (aus der Vorstellungs-Tafel herausgezogen, damit auch die
 * Duell-Paarung und der Arena-Adapter dieselbe Zahl lesen). Rein, laeuft im Browser und auf dem Server.
 */
import type { Player, PlayerAttributeSheetStats } from "@/lib/data/olyDataTypes";
import { berechneSlotAufschlag, type MatchdaySlotRoleDefinition } from "@/lib/lineups/matchday-slot-roles";

/** Football-Sonderfall des Motors (`FOOTBALL_SLOT_AUFSCHLAG_SKALA` in battle-mode.engine.js); Drift-Test im Testfile. */
export const VORSTELLUNG_FOOTBALL_SLOT_SKALA = 0.35;

export function rundeEignung(wert: number | null): number | null {
  return wert == null || !Number.isFinite(wert) ? null : Math.round(wert);
}

/** Gewichteter Schnitt im Grundprofil der Disziplin -- nur Rueckfall, wenn `disciplineRatings` den Wert nicht traegt (wie `gewichtet()` im Motor). */
function grundSchnitt(role: MatchdaySlotRoleDefinition | null, stats: PlayerAttributeSheetStats | null | undefined): number | null {
  const profil = role?.baseWeightProfile;
  if (!profil || !stats) return null;
  let summe = 0;
  let gewicht = 0;
  for (const [attribut, g] of Object.entries(profil)) {
    const wert = (stats as Record<string, number | null | undefined>)[attribut];
    if (!g || g <= 0 || wert == null || !Number.isFinite(wert)) continue;
    summe += g * wert;
    gewicht += g;
  }
  return gewicht > 0 ? summe / gewicht : null;
}

/** Rohe Eignung + Slot-Bonus eines Spielers in einer Rolle. Die Funktion, die die Tafel fuer ALLE Teams nutzt. */
export function eignungImSlot(input: {
  disciplineId: string;
  player: Pick<Player, "disciplineRatings">;
  stats: PlayerAttributeSheetStats | null | undefined;
  role: MatchdaySlotRoleDefinition | null;
}): { roh: number | null; slotBonus: number | null; eignung: number | null } {
  const { disciplineId, player, stats, role } = input;
  const gespeichert = player.disciplineRatings?.[disciplineId];
  const roh = typeof gespeichert === "number" && Number.isFinite(gespeichert) ? gespeichert : grundSchnitt(role, stats);
  const skala = disciplineId === "football" ? VORSTELLUNG_FOOTBALL_SLOT_SKALA : 1;
  const slotBonus = berechneSlotAufschlag(role, stats, skala);
  const eignung = roh == null ? null : roh + (slotBonus ?? 0);
  return { roh, slotBonus, eignung: rundeEignung(eignung) };
}
