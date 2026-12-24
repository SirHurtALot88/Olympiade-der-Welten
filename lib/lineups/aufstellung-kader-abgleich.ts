/**
 * OFFENE AUFSTELLUNGEN UND KADER (23.12.): wer den Kader verlaesst, steht in keiner offenen Aufstellung mehr.
 *
 * Anlass: zur Saisonmitte verkauft die KI minutenlang im Hintergrund. In dieser Zeit entstandene KI-Aufstellungen nannten
 * danach Spieler ohne Kader; die Score-Rechnung kennt sie nicht (`missing_scores`), und der Spieltag liess sich nicht buchen.
 *
 * „Offen“ heisst: aktuelle Saison, ab dem laufenden Spieltag, nicht `resolved`, und die Disziplin-Seite ist noch nicht gebucht.
 * Gebuchte Seiten bleiben Wort fuer Wort stehen (Ergebnis, Fatigue- und Verletzungs-Buchhaltung lesen sie).
 */
import { listBookedMatchdaySides } from "@/lib/ai/ai-frozen-draft-blocked-repair";
import type { GameState, LineupDraft } from "@/lib/data/olyDataTypes";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";

export type KaderFremderEintrag = { teamId: string; matchdayId: string; playerId: string };

const schluessel = (teamId: string, playerId: string) => `${teamId}::${playerId}`;

function kaderSchluessel(gameState: GameState): Set<string> {
  return new Set(gameState.rosters.map((roster) => schluessel(roster.teamId, roster.playerId)));
}

function istOffenerEntwurf(gameState: GameState, draft: LineupDraft): boolean {
  if (draft.status === "resolved" || draft.seasonId !== gameState.season.id) return false;
  const tage = gameState.season.matchdayIds ?? [];
  const heute = tage.indexOf(gameState.matchdayState?.matchdayId ?? "");
  return heute >= 0 && tage.indexOf(draft.matchdayId) >= heute;
}

function gebuchteSeiten(gameState: GameState, draft: LineupDraft): Set<"d1" | "d2"> {
  return listBookedMatchdaySides(gameState, { saveId: draft.saveId, seasonId: draft.seasonId, matchdayId: draft.matchdayId });
}

function entferne(
  gameState: GameState,
  istWeg: (teamId: string, playerId: string) => boolean,
  /** Darf der Entwurf dieses Teams an einem schon laufenden Spieltag angefasst werden? */
  auchImLaufendenSpieltag: (teamId: string) => boolean,
): { gameState: GameState; entfernt: KaderFremderEintrag[] } {
  const entfernt: KaderFremderEintrag[] = [];
  const entwuerfe = (gameState.seasonState.lineupDrafts ?? []).map((draft) => {
    if (!istOffenerEntwurf(gameState, draft) || !draft.entries.some((entry) => istWeg(draft.teamId, entry.playerId))) {
      return draft;
    }
    const gebucht = gebuchteSeiten(gameState, draft);
    if (gebucht.size > 0 && !auchImLaufendenSpieltag(draft.teamId)) return draft;
    const weg = draft.entries.filter((entry) => !gebucht.has(entry.disciplineSide) && istWeg(draft.teamId, entry.playerId));
    if (weg.length === 0) return draft;
    for (const entry of weg) entfernt.push({ teamId: draft.teamId, matchdayId: draft.matchdayId, playerId: entry.playerId });
    return {
      ...draft,
      entries: draft.entries.filter((entry) => !weg.includes(entry)),
      abgaenge: [...new Set([...(draft.abgaenge ?? []), ...weg.map((entry) => entry.playerId)])],
      updatedAt: new Date().toISOString(),
    };
  });
  if (entfernt.length === 0) return { gameState, entfernt };
  return { gameState: { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts: entwuerfe } }, entfernt };
}

/** Eintraege offener Aufstellungen, deren Spieler nicht (mehr) im Kader des Teams steht. */
export function findeKaderFremdeEintraege(gameState: GameState): KaderFremderEintrag[] {
  const kader = kaderSchluessel(gameState);
  return entferne(gameState, (teamId, playerId) => !kader.has(schluessel(teamId, playerId)), () => true).entfernt;
}

/**
 * Netz beim Aufstellen und Buchen: alle kaderfremden Eintraege aus offenen Aufstellungen nehmen. Eine KI-Aufstellung ist
 * danach unvollstaendig und wird vom KI-Batch neu gebildet. Unveraendert (dieselbe Referenz), wenn nichts zu tun ist.
 */
export function entferneKaderFremdeEintraege(gameState: GameState): { gameState: GameState; entfernt: KaderFremderEintrag[] } {
  if (!(gameState.seasonState.lineupDrafts ?? []).length) return { gameState, entfernt: [] };
  const kader = kaderSchluessel(gameState);
  return entferne(gameState, (teamId, playerId) => !kader.has(schluessel(teamId, playerId)), () => true);
}

/**
 * An der Schreibstelle: wer zwischen `vorher` und `nachher` den Kader verlassen hat, faellt aus den offenen Aufstellungen.
 * Laeuft der Spieltag schon, besetzt bei KI-Teams die Frozen-Reparatur nach (`repairFrozenAiDraftsWithBlockedPlayers`),
 * entfernt wird dann nur bei Menschen.
 */
export function entferneAbgaengeAusAufstellungen(vorher: GameState | null | undefined, nachher: GameState): GameState {
  if (!vorher || vorher.rosters === nachher.rosters || !(nachher.seasonState.lineupDrafts ?? []).length) return nachher;
  const danach = kaderSchluessel(nachher);
  const weg = new Set<string>();
  for (const roster of vorher.rosters) {
    const key = schluessel(roster.teamId, roster.playerId);
    if (!danach.has(key)) weg.add(key);
  }
  if (weg.size === 0) return nachher;
  let einstellungen: ReturnType<typeof buildTeamControlSettingsMap> | null = null;
  const istMensch = (teamId: string) => {
    einstellungen ??= buildTeamControlSettingsMap(nachher.teams, nachher.seasonState.teamControlSettings);
    return (einstellungen[teamId]?.controlMode ?? "manual") === "manual";
  };
  return entferne(nachher, (teamId, playerId) => weg.has(schluessel(teamId, playerId)), istMensch).gameState;
}
