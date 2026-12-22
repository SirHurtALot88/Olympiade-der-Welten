/**
 * ZUSAGE IM BRIEF (Chris 22.12.): welche Disziplinen fallen in die zugesagten Spieltage, mit Zahl der Plaetze und dem heutigen Kaderrang des Spielers.
 * Fuer jeden Brief mit Einsatz-Zusage. Rang = Eignung im Kader, dieselbe Rechnung wie bei den Spieler-Forderungen. Reine Anzeige.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { rankPlayersForDiscipline } from "@/lib/morale/player-demands-service";

export type ZusageDisziplin = {
  spieltag: number;
  disziplinId: string;
  name: string;
  plaetze: number;
  /** Rang im eigenen Kader nach Eignung (1 = bester). */
  rang: number;
  kaderGroesse: number;
  eignung: number;
  /** Sein Rang liegt innerhalb der Plaetze: nach Eignung kaeme er rein. */
  drin: boolean;
};

export function zusageDisziplinen(gameState: GameState, input: { teamId: string; playerId: string; abSpieltag: number; bisSpieltag: number }): ZusageDisziplin[] {
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === input.teamId).map((r) => r.playerId));
  if (!imKader.has(input.playerId)) return [];
  const kader = gameState.players.filter((p) => imKader.has(p.id));
  const aus: ZusageDisziplin[] = [];
  for (let spieltag = input.abSpieltag; spieltag <= input.bisSpieltag; spieltag += 1) {
    const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
    const plan = (gameState.seasonState.disciplineSchedule ?? []).find((e) => e.seasonId === gameState.season.id && e.matchdayId === matchdayId);
    for (const slot of [plan?.discipline1, plan?.discipline2]) {
      if (!slot?.playerCount) continue;
      const rang = new Map(rankPlayersForDiscipline(kader, slot.disciplineId)).get(input.playerId);
      if (rang == null) continue;
      aus.push({
        spieltag,
        disziplinId: slot.disciplineId,
        name: slot.displayName,
        plaetze: slot.playerCount,
        rang,
        kaderGroesse: kader.length,
        eignung: Math.round(kader.find((p) => p.id === input.playerId)?.disciplineRatings[slot.disciplineId] ?? 0),
        drin: rang <= slot.playerCount,
      });
    }
  }
  return aus;
}
