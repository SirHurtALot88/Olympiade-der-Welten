/**
 * PLAYOFF IN DER ARENA (Teil 2, 22.12.): jedes Spiel mit derselben Arena-Engine wie ein Spieltag (Node-Runner, ohne Bild);
 * die Paarungen legt `playoff-anlegen.ts` am letzten Spieltag an. Ergebnis und Eingaben stehen in `seasonState.playoffSerie`; die Ansicht spielt genau diese
 * Eingaben ab. Sind beide Duelle entschieden, entsteht `seasonState.aufstiegPlayoffErgebnis`, das der Saisonwechsel bucht.
 * Nur auf dem Server (Worker-Runner).
 *
 * Chris/PM 22.12.: Aufstellung automatisch, verletzte Spieler fehlen (außer ein Team hätte dann keine sechs), keine PP, Punkte
 * oder Preisgelder; die Tabelle bleibt unberührt.
 */
import { buildAiLegacyLineupPreview } from "@/lib/ai/ai-legacy-lineup-engine";
import { runArenaFixturesNode } from "@/lib/battle/arena-node-runner";
import { buildArenaMatchSeed } from "@/lib/battle/arena-seed";
import type { GameState, LeagueMovementPlayoffRecord, LineupDraft, PlayoffArenaSpiel } from "@/lib/data/olyDataTypes";
import { isPlayerAvailabilityInjured } from "@/lib/fatigue/fatigue-injury-service";
import type { ArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { ARENA_REPLAY_VERSION, type ArenaReplayDisziplin } from "@/lib/foundation/battle-arena/arena-replay-umschlag";
import { leseTeamStrategie } from "@/lib/foundation/battle-arena/arena-strategie-adapter";
import { istStrategieVorlagenAktiv } from "@/lib/lineups/strategie-vorlagen";
import { buildMatchdayMutatorTraitsBySide } from "@/lib/lineups/legacy-lineup-modifiers";
import { loadLocalLegacyLineupContextFromGameState } from "@/lib/lineups/legacy-lineup-local-service";
import { scaleArenaPlayerByMultiplier } from "@/lib/morale/form-moral-modifikator";
import { findLeagueMovementLog } from "@/lib/season/league-movement-service";
import { erstellePlayoffSerie, standDesDuells } from "@/lib/season/playoff-anlegen";
import { PLAYOFF_MUEDIGKEIT_JE_SPIEL } from "@/lib/season/playoff-serie";
import { playoffSpielstand, playoffSpieltagId } from "@/lib/season/playoff-spielstand";

const MIN_EINSATZFAEHIG = 6;

function verletzteFuer(gameState: GameState, teamIds: readonly string[]): ArenaVerletzungsstand {
  const verletzt = new Set(
    (gameState.seasonState.playerAvailabilityState ?? []).filter((e) => isPlayerAvailabilityInjured(e)).map((e) => e.playerId),
  );
  const gesperrt = new Set<`${string}::${string}`>();
  for (const teamId of teamIds) {
    const kader = gameState.rosters.filter((r) => r.teamId === teamId);
    // Kein Team darf wegen Verletzter nicht antreten können.
    if (kader.filter((r) => !verletzt.has(r.playerId)).length < MIN_EINSATZFAEHIG) continue;
    for (const r of kader) if (verletzt.has(r.playerId)) gesperrt.add(`${teamId}::${r.playerId}`);
  }
  return { heuteVerletzt: new Set(), gesperrt };
}

type Runner = typeof runArenaFixturesNode;

/** Aufstellung beider Teams: dieselbe automatische Wahl wie für KI-Teams, ohne Formkarten. */
function baueAufstellungen(stand: GameState, saveId: string, seasonId: string, matchdayId: string, teamIds: readonly string[]): LineupDraft[] {
  return teamIds.flatMap((teamId): LineupDraft[] => {
    // Ohne Aufstellung stellt der Motor reihum auf; ein Playoff-Spiel scheitert nie daran.
    let entries: LineupDraft["entries"] = [];
    try {
      const kontext = loadLocalLegacyLineupContextFromGameState(stand, { saveId, seasonId, matchdayId, teamId });
      if (kontext.ok) entries = buildAiLegacyLineupPreview(kontext.context, "sqlite").entries as LineupDraft["entries"];
    } catch (error) {
      console.warn("[playoff] keine automatische Aufstellung", teamId, error);
    }
    if (entries.length === 0) return [];
    return [{ lineupId: `${matchdayId}-${teamId}`, saveId, seasonId, matchdayId, teamId, status: "submitted", entries, createdAt: matchdayId, updatedAt: matchdayId }];
  });
}

/** Je früherem Einsatz im Duell ein Stück müder. */
export function muedeKader<T extends { id: string; d: Record<string, number>; a: Record<string, number> }>(
  kader: T[],
  bisher: readonly Pick<PlayoffArenaSpiel, "eingesetzt">[],
): T[] {
  return kader.map((spieler) => {
    const einsaetze = bisher.filter((spiel) => spiel.eingesetzt?.includes(spieler.id)).length;
    return einsaetze === 0 ? spieler : scaleArenaPlayerByMultiplier(spieler, 1 - einsaetze * PLAYOFF_MUEDIGKEIT_JE_SPIEL);
  });
}

/** Rechnet das nächste Spiel eines Duells. Unverändert, wenn das Duell entschieden ist oder es keine Serie gibt. */
export async function spieleNaechstesPlayoffSpiel(
  gameState: GameState,
  input: { saveId: string; duellNr: number; runner?: Runner },
): Promise<GameState> {
  const serie = gameState.seasonState.playoffSerie;
  // Nach dem gebuchten Auf-/Abstieg wird nichts mehr gespielt.
  if (!serie || serie.seasonId !== gameState.season.id || findLeagueMovementLog(gameState, serie.seasonId)) return gameState;
  const duell = serie.duelle.find((d) => d.nr === input.duellNr);
  if (!duell) return gameState;
  const index = standDesDuells(duell).naechstesSpiel;
  if (index == null) return gameState;

  const disziplinId = duell.disziplinen[index]!;
  const matchdayId = playoffSpieltagId(serie.seasonId, duell.nr, index);
  const teamIds = [duell.liga1TeamId, duell.liga2TeamId] as const;
  const spielort = { matchdayId, disziplinId, heimTeamId: teamIds[0], gastTeamId: teamIds[1] };
  const entwuerfe = baueAufstellungen(playoffSpielstand(gameState, spielort), input.saveId, serie.seasonId, matchdayId, teamIds);
  const stand = playoffSpielstand(gameState, { ...spielort, entwuerfe });
  // Derselbe Mutator-Wurf, den die Ansicht für diesen Spieltag rechnet (gezeigt = gebucht).
  const mutatoren = buildMatchdayMutatorTraitsBySide({
    saveId: input.saveId,
    seasonId: serie.seasonId,
    matchdayId,
    d1DisciplineId: disziplinId,
    d2DisciplineId: null,
  }).d1;
  const verletzungsstand = verletzteFuer(gameState, teamIds);
  const strategieAn = istStrategieVorlagenAktiv();
  // Eingaben des Spiels: sie gehen an die Engine UND in den Spielstand (die Ansicht spielt genau diese ab).
  const replay: ArenaReplayDisziplin = {
    version: ARENA_REPLAY_VERSION,
    disciplineId: disziplinId,
    side: "d1",
    eingabeHash: "",
    gebuchtAm: matchdayId,
    gruppen: [[...teamIds]],
    teams: Object.fromEntries(
      teamIds.map((teamId) => {
        const strategie = strategieAn ? leseTeamStrategie(stand, teamId, matchdayId, disziplinId) : null;
        return [
          teamId,
          {
            kader: muedeKader(buildArenaTeam(stand, teamId, undefined, verletzungsstand), duell.spiele),
            aufstellung: buildArenaAufstellung(stand, teamId, matchdayId, verletzungsstand),
            ...(strategie != null ? { strategie } : {}),
          },
        ];
      }),
    ),
  };
  const seed = buildArenaMatchSeed({
    saveId: input.saveId,
    seasonId: serie.seasonId,
    matchdayId,
    disciplineId: disziplinId,
    homeTeamId: teamIds[0],
    awayTeamId: teamIds[1],
  });
  const [ergebnis] = await (input.runner ?? runArenaFixturesNode)(
    stand,
    [{ homeTeamId: teamIds[0], awayTeamId: teamIds[1], seed, matchdayId }],
    disziplinId,
    { verletzungsstand, gebucht: replay, mutatoren },
  );
  if (!ergebnis) throw new Error("playoff_ohne_ergebnis");
  const [punkteLiga1, punkteLiga2] = ergebnis.seiten;
  const spiel: PlayoffArenaSpiel = {
    disziplinId,
    punkteLiga1,
    punkteLiga2,
    siegerTeamId: punkteLiga1 === punkteLiga2 ? null : punkteLiga1 > punkteLiga2 ? teamIds[0] : teamIds[1],
    eingesetzt: ergebnis.boxscore.flatMap((e) => (e.playerId ? [e.playerId] : [])),
    entwuerfe,
    replay: { ...replay, eingabeHash: seed },
  };
  const duelle = serie.duelle.map((d) => (d.nr === duell.nr ? { ...d, spiele: [...d.spiele, spiel] } : d));
  return mitErgebnis({ ...gameState, seasonState: { ...gameState.seasonState, playoffSerie: { ...serie, duelle } } });
}

/** Sind alle Duelle entschieden, steht das Ergebnis fest, das der Saisonwechsel bucht. */
function mitErgebnis(gameState: GameState): GameState {
  const serie = gameState.seasonState.playoffSerie!;
  if (serie.duelle.some((d) => standDesDuells(d).siegerTeamId == null)) return gameState;
  const duelle: LeagueMovementPlayoffRecord[] = serie.duelle.map((d) => ({
    nr: d.nr,
    liga1TeamId: d.liga1TeamId,
    liga1Rang: d.liga1Rang,
    liga2TeamId: d.liga2TeamId,
    liga2Rang: d.liga2Rang,
    spiele: d.spiele.map((s) => ({ disziplinId: s.disziplinId, siegerTeamId: s.siegerTeamId })),
    siegerTeamId: standDesDuells(d).siegerTeamId!,
  }));
  return { ...gameState, seasonState: { ...gameState.seasonState, aufstiegPlayoffErgebnis: { seasonId: serie.seasonId, duelle } } };
}

/** Alle noch offenen Spiele (Saisonwechsel: niemand wartet auf Abwesende; auch für reine KI-Duelle). */
export async function spielePlayoffZuEnde(gameState: GameState, input: { saveId: string; runner?: Runner }): Promise<GameState> {
  let stand = erstellePlayoffSerie(gameState);
  for (const duell of stand.seasonState.playoffSerie?.duelle ?? []) {
    for (let i = 0; i < 3; i++) stand = await spieleNaechstesPlayoffSpiel(stand, { ...input, duellNr: duell.nr });
  }
  return stand;
}

/** Saisonwechsel: offene Spiele rechnen. Scheitert die Rechnung, bleibt der Stand und der Wechsel bucht den Stärkewurf. */
export async function playoffVorSaisonwechsel(save: {
  saveId: string;
  gameState: GameState;
}): Promise<{ gameState: GameState; warnings: string[] }> {
  try {
    return { gameState: await spielePlayoffZuEnde(save.gameState, { saveId: save.saveId }), warnings: [] };
  } catch (error) {
    console.error("[playoff] Arena-Rechnung beim Saisonwechsel gescheitert", error);
    return { gameState: save.gameState, warnings: ["playoff_arena_fehlgeschlagen"] };
  }
}
