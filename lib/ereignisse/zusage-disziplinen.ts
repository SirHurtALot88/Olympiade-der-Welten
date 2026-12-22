/**
 * ZUSAGE IM BRIEF (Chris 22.12.): welche Disziplinen fallen in die zugesagten Spieltage, mit Zahl der Plaetze und dem heutigen Kaderrang des Spielers.
 * Fuer jeden Brief mit Einsatz-Zusage. Rang = Eignung im Kader, dieselbe Rechnung wie bei den Spieler-Forderungen. Reine Anzeige.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { rankPlayersForDiscipline } from "@/lib/morale/player-demands-service";
import { getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";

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

export type ZusageSpieltag = {
  spieltag: number;
  /** Noch offene Disziplinen, in denen er an diesem Spieltag stehen kann. */
  offen: ZusageDisziplin[];
  /** Disziplin, in der er an diesem Spieltag schon gewertet wurde. Dann ist der Einsatz drin. */
  dabei: string | null;
};

/** Alle Spieltage der Zusage, auch schon gespielte: die Zahl der Spieltage bleibt sichtbar. Je Spieltag zaehlt hoechstens ein Einsatz. */
export function zusageSpieltage(gameState: GameState, input: { teamId: string; playerId: string; abSpieltag: number; bisSpieltag: number; disziplinId?: string }): ZusageSpieltag[] {
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === input.teamId).map((r) => r.playerId));
  if (!imKader.has(input.playerId)) return [];
  const kader = gameState.players.filter((p) => imKader.has(p.id));
  const aus: ZusageSpieltag[] = [];
  for (let spieltag = input.abSpieltag; spieltag <= input.bisSpieltag; spieltag += 1) {
    const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
    const plan = (gameState.seasonState.disciplineSchedule ?? []).find((e) => e.seasonId === gameState.season.id && e.matchdayId === matchdayId);
    const gewertet = matchdayId ? getMatchdayScoringProgress(gameState, matchdayId) : null;
    const seiten = [
      { side: "d1", slot: plan?.discipline1, erledigt: gewertet?.d1.scored ?? false },
      { side: "d2", slot: plan?.discipline2, erledigt: gewertet?.d2.scored ?? false },
    ] as const;
    const meine = (gameState.seasonState.lineupDrafts ?? [])
      .filter((d) => d.teamId === input.teamId && d.seasonId === gameState.season.id && d.matchdayId === matchdayId)
      .flatMap((d) => d.entries)
      .filter((e) => e.playerId === input.playerId || e.activePlayerId === input.playerId);
    const dabei = seiten.find((x) => x.erledigt && meine.some((e) => e.disciplineSide === x.side))?.slot?.displayName ?? null;
    const offen: ZusageDisziplin[] = [];
    for (const { slot, erledigt } of seiten) {
      // Schon gewertete Disziplinen sind keine Moeglichkeit mehr; wer schon dabei war, steht an dem Spieltag nicht noch einmal.
      if (!slot?.playerCount || erledigt || dabei || (input.disziplinId && slot.disciplineId !== input.disziplinId)) continue;
      const rang = new Map(rankPlayersForDiscipline(kader, slot.disciplineId)).get(input.playerId);
      if (rang == null) continue;
      offen.push({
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
    aus.push({ spieltag, offen, dabei });
  }
  return aus;
}

export function zusageDisziplinen(gameState: GameState, input: { teamId: string; playerId: string; abSpieltag: number; bisSpieltag: number }): ZusageDisziplin[] {
  return zusageSpieltage(gameState, input).flatMap((t) => t.offen);
}
