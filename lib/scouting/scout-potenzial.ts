/**
 * SCOUTING-AUFTRÄGE: das Potenzial eines Funds als Spanne (18.12.).
 *
 * Chris, 18.12.: „dann wüsste ich halt gerne, wie hoch auch das Potenzial ist, wenn ich die Spieler scoute. Bei den anderen kann das
 * ruhig vernebelt sein und auch krass vernebelt sein, mit so 30 Punkte Range oder so.“
 *
 * Reine Anzeige (keine Wertung): der Scout zeigt, was er auf seiner Wissensstufe sieht. Je mehr er über den Spieler weiß, desto
 * schmaler die Spanne: Stufe 0 etwa 30 Punkte, Stufe 5 (oder eigener Kader, oder Nebel aus) genau.
 *
 * NEBEL: die Spanne ist NICHT um den wahren Wert zentriert (sonst verriete die Mitte ihn), sondern um einen festen, aus Spieler und
 * Saison gewürfelten Anteil verschoben; der wahre Wert liegt immer drin. Dieselbe Spanne bei jedem Ansehen, bei höherer Stufe liegt die
 * schmalere Spanne in der breiteren (kein Widerspruch beim Reifen). Die Quelle ist `playerPotential[].hiddenPotentialScore`.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";

/** Breite der gezeigten Spanne je Wissensstufe 0 bis 5 (Stufe 5 = genau). */
export const SCOUT_POTENZIAL_BREITE = [30, 20, 14, 10, 6, 1] as const;
/** „Talent“, wenn schon die UNTERGRENZE der gezeigten Spanne so weit über der heutigen Stärke liegt. */
export const SCOUT_TALENT_ABSTAND = 10;

export type ScoutPotenzial = {
  von: number;
  bis: number;
  exakt: boolean;
  /** Heutige Stärke (CA aus den vier Achsen, die jeder genau sieht). */
  heute: number;
  /** Die Untergrenze liegt mindestens `SCOUT_TALENT_ABSTAND` über der heutigen Stärke: sicher Luft nach oben. */
  talent: boolean;
};

function fnv(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

/** Die Spanne für einen wahren Potenzialwert auf der Wissensstufe `stufe` (rein, damit sie sich testen lässt). */
export function potenzialSpanne(wahr: number, stufe: number, anteil: number, nebelAus: boolean): { von: number; bis: number; exakt: boolean } {
  const w = Math.max(1, Math.min(99, Math.round(wahr)));
  const breite = nebelAus ? 1 : SCOUT_POTENZIAL_BREITE[Math.max(0, Math.min(5, Math.floor(stufe)))]!;
  if (breite <= 1) return { von: w, bis: w, exakt: true };
  const versatz = Math.floor(Math.max(0, Math.min(0.9999, anteil)) * (breite - 1));
  const von = Math.max(1, Math.min(100 - breite, w - versatz));
  return { von, bis: von + breite - 1, exakt: false };
}

/**
 * Das Potenzial, das `teamId` bei diesem Spieler auf Wissensstufe `stufe` sieht; `null`, wenn der Spielstand keinen Potenzialwert hat.
 * Der eigene Kader sieht es genau.
 */
export function scoutPotenzialFuer(gameState: GameState, teamId: string, player: Player, stufe: number): ScoutPotenzial | null {
  const record = gameState.playerPotential?.find((r) => r.playerId === player.id);
  const wahr = record?.hiddenPotentialScore;
  if (typeof wahr !== "number" || !Number.isFinite(wahr) || wahr <= 0) return null;
  const eigen = gameState.rosters.some((r) => r.teamId === teamId && r.playerId === player.id);
  const spanne = potenzialSpanne(wahr, eigen ? 5 : stufe, fnv(`${player.id}|${gameState.season.id}`), isScoutingNebelAus(gameState));
  const heute = Math.round(computeCurrentAbilityScore(player.coreStats) ?? 0);
  return { ...spanne, heute, talent: spanne.von >= heute + SCOUT_TALENT_ABSTAND };
}

/** Text der Spanne: „55–84“ bzw. genau „72“. */
export function potenzialText(p: Pick<ScoutPotenzial, "von" | "bis" | "exakt">): string {
  return p.exakt ? String(p.von) : `${p.von}–${p.bis}`;
}
