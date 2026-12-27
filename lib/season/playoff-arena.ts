/**
 * PLAYOFF IN DER ARENA (Teil 2, 22.12.): jedes Spiel mit derselben Arena-Engine wie ein Spieltag (Node-Runner, ohne Bild);
 * die Paarungen legt `playoff-anlegen.ts` am letzten Spieltag an. Ergebnis und Eingaben stehen in `seasonState.playoffSerie`; die Ansicht spielt genau diese
 * Eingaben ab. Sind beide Duelle entschieden, entsteht `seasonState.aufstiegPlayoffErgebnis`, das der Saisonwechsel bucht.
 * Nur auf dem Server (Worker-Runner).
 *
 * Chris 22.12.: „im Endeffekt ist das nichts anderes als ein Extra-Spieltag“. Wer selbst aufstellt, spielt mit seiner
 * Einsatzliste (Formkarten, Kapitän), alle anderen stellt die KI wie an jedem Spieltag auf. Verletzte fehlen (außer ein Team
 * hätte dann keine sechs); keine PP, Punkte oder Preisgelder, die Tabelle bleibt unberührt.
 */
import { buildAiLegacyLineupPreviewWithModifiers } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { runArenaFixturesNode } from "@/lib/battle/arena-node-runner";
import { buildArenaMatchSeed } from "@/lib/battle/arena-seed";
import type { GameState, LeagueMovementPlayoffRecord, LineupDraft, PlayoffArenaSpiel } from "@/lib/data/olyDataTypes";
import { ermittlePlayoffVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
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
import { buchePlayoffSpieltag } from "@/lib/season/playoff-buchung";
import { PLAYOFF_MUEDIGKEIT_JE_SPIEL } from "@/lib/season/playoff-serie";
import { offenePlayoffSerie, playoffAufstellung, playoffStelltSelbstAuf } from "@/lib/season/playoff-lage";
import {
  playoffDisziplinenDerRunde,
  playoffRundeVonSpiel,
  playoffSeiteVonSpiel,
  playoffSicht,
  playoffSpieltagId,
} from "@/lib/season/playoff-spielstand";

type Runner = typeof runArenaFixturesNode;

/** KI-Aufstellung samt Formkarten und Kapitän, wie an jedem Spieltag. Ohne Ergebnis stellt der Motor reihum auf. */
function kiAufstellung(stand: GameState, saveId: string, seasonId: string, matchdayId: string, teamId: string): LineupDraft | null {
  try {
    const kontext = loadLocalLegacyLineupContextFromGameState(stand, { saveId, seasonId, matchdayId, teamId });
    if (!kontext.ok) return null;
    const { preview, modifiers } = buildAiLegacyLineupPreviewWithModifiers(kontext.context, "sqlite");
    if (preview.entries.length === 0) return null;
    return {
      lineupId: `${matchdayId}-${teamId}`,
      saveId,
      seasonId,
      matchdayId,
      teamId,
      status: "resolved",
      entries: preview.entries as LineupDraft["entries"],
      modifiers,
      createdAt: matchdayId,
      updatedAt: matchdayId,
    };
  } catch (error) {
    console.warn("[playoff] keine automatische Aufstellung", teamId, error);
    return null;
  }
}

/** Wer selbst aufstellt, hat noch nicht abgegeben: dieses Spiel wartet (außer beim Saisonwechsel). */
export class PlayoffAufstellungFehlt extends Error {
  constructor(readonly teamId: string) {
    super("playoff_aufstellung_fehlt");
  }
}

export type PlayoffRundenAufstellung = {
  duellNr: number;
  runde: 1 | 2;
  matchdayId: string;
  /** `null`, wenn die KI keine Aufstellung zustande bringt. */
  entwurf: LineupDraft | null;
  /** `true`: noch nichts gespeichert, das ist der Vorschlag der Assistentin. */
  istVorschlag: boolean;
};

/** Die Aufstellung eines Teams für die laufende Runde seines Duells: die gespeicherte, sonst der Vorschlag der Assistentin. */
export function playoffRundenAufstellung(gameState: GameState, saveId: string, teamId: string): PlayoffRundenAufstellung | null {
  const serie = offenePlayoffSerie(gameState);
  const duell = serie?.duelle.find((d) => d.liga1TeamId === teamId || d.liga2TeamId === teamId);
  const index = duell ? standDesDuells(duell).naechstesSpiel : null;
  if (!serie || !duell || index == null) return null;
  const runde = playoffRundeVonSpiel(index);
  const matchdayId = playoffSpieltagId(serie.seasonId, duell.nr, runde);
  const kopf = { duellNr: duell.nr, runde, matchdayId };
  const eigene = playoffAufstellung(gameState, teamId, matchdayId);
  if (eigene) return { ...kopf, entwurf: eigene, istVorschlag: false };
  const vorschlag = kiAufstellung(playoffSicht(gameState, matchdayId), saveId, serie.seasonId, matchdayId, teamId);
  return { ...kopf, entwurf: vorschlag ? { ...vorschlag, status: "submitted" } : null, istVorschlag: true };
}

/** Übernimmt den Vorschlag als abgegebene Aufstellung; unverändert, wenn schon eine da ist. */
export function uebernehmePlayoffVorschlag(gameState: GameState, saveId: string, teamId: string): GameState {
  const runde = playoffRundenAufstellung(gameState, saveId, teamId);
  if (!runde?.istVorschlag || !runde.entwurf) return gameState;
  const andere = (gameState.seasonState.lineupDrafts ?? []).filter((e) => !(e.teamId === teamId && e.matchdayId === runde.matchdayId));
  return { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts: [...andere, runde.entwurf] } };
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

/**
 * Rechnet das nächste Spiel eines Duells. Unverändert, wenn das Duell entschieden ist oder es keine Serie gibt. `ohneWarten`
 * (Saisonwechsel): fehlt eine Aufstellung, stellt die KI auf.
 */
export async function spieleNaechstesPlayoffSpiel(
  gameState: GameState,
  input: { saveId: string; duellNr: number; runner?: Runner; ohneWarten?: boolean },
): Promise<GameState> {
  const serie = gameState.seasonState.playoffSerie;
  // Nach dem gebuchten Auf-/Abstieg wird nichts mehr gespielt.
  if (!serie || serie.seasonId !== gameState.season.id || findLeagueMovementLog(gameState, serie.seasonId)) return gameState;
  const duell = serie.duelle.find((d) => d.nr === input.duellNr);
  if (!duell) return gameState;
  const index = standDesDuells(duell).naechstesSpiel;
  if (index == null) return gameState;

  const disziplinId = duell.disziplinen[index]!;
  const runde = playoffRundeVonSpiel(index);
  const seite = playoffSeiteVonSpiel(index);
  const matchdayId = playoffSpieltagId(serie.seasonId, duell.nr, runde);
  const teamIds = [duell.liga1TeamId, duell.liga2TeamId] as const;
  // Zweites Spiel der Runde: dieselben Aufstellungen wie im ersten.
  const ausDerRunde = duell.spiele.find((s) => s.replay.gebuchtAm === matchdayId)?.entwuerfe;
  let entwuerfe = ausDerRunde ?? [];
  if (!ausDerRunde) {
    const sicht = playoffSicht(gameState, matchdayId);
    entwuerfe = teamIds.flatMap((teamId): LineupDraft[] => {
      const eigene = playoffAufstellung(gameState, teamId, matchdayId);
      if (eigene) return [eigene];
      if (!input.ohneWarten && playoffStelltSelbstAuf(gameState, teamId)) throw new PlayoffAufstellungFehlt(teamId);
      const ki = kiAufstellung(sicht, input.saveId, serie.seasonId, matchdayId, teamId);
      return ki ? [ki] : [];
    });
  }
  const stand = playoffSicht(gameState, matchdayId, entwuerfe);
  // Derselbe Mutator-Wurf, den die Ansicht für diesen Spieltag rechnet (gezeigt = gebucht).
  const [d1, d2] = playoffDisziplinenDerRunde(duell, runde);
  const mutatoren = buildMatchdayMutatorTraitsBySide({
    saveId: input.saveId,
    seasonId: serie.seasonId,
    matchdayId,
    d1DisciplineId: d1 ?? null,
    d2DisciplineId: d2 ?? null,
  })[seite];
  const verletzungsstand = ermittlePlayoffVerletzungsstand(stand, input.saveId, matchdayId, teamIds);
  const strategieAn = istStrategieVorlagenAktiv();
  // Eingaben des Spiels: sie gehen an die Engine UND in den Spielstand (die Ansicht spielt genau diese ab).
  const replay: ArenaReplayDisziplin = {
    version: ARENA_REPLAY_VERSION,
    disciplineId: disziplinId,
    side: seite,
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
  // Die gespielten Aufstellungen stehen wie an jedem Spieltag im Spielstand: gelegte Formkarten sind damit verbraucht.
  const gespielt = new Set(entwuerfe.map((e) => `${e.teamId}|${e.matchdayId}`));
  const lineupDrafts = [
    ...(gameState.seasonState.lineupDrafts ?? []).filter((e) => !gespielt.has(`${e.teamId}|${e.matchdayId}`)),
    ...entwuerfe.map((e) => ({ ...e, status: "resolved" as const })),
  ];
  const gespielterStand = { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts, playoffSerie: { ...serie, duelle } } };
  // Nach Spiel 2 (Runde 1) und nach der Entscheidung ist der Spieltag zu Ende: dann wird er gebucht.
  const rundeFertig = index >= 1;
  return mitErgebnis(rundeFertig ? buchePlayoffSpieltag(gespielterStand, { saveId: input.saveId, duell, matchdayId }) : gespielterStand);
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
    for (let i = 0; i < 3; i++) stand = await spieleNaechstesPlayoffSpiel(stand, { ...input, duellNr: duell.nr, ohneWarten: true });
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
