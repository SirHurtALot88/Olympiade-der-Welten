/**
 * GEZEIGT = GEBUCHT AUCH IM REPLAY (06.12., docs/design/replay-gebucht-06-12.md).
 *
 * Waechter: eine gebuchte Arena-Seite, erneut abgespielt NACHDEM sich der Spielstand bewegt hat (Training hebt Attribute,
 * eine neue Verletzung kostet 50 %), muss bit-genau das gebuchte Spiel zeigen. Dafuer legt der Apply beim Buchen die
 * Team-Eingaben ab (`baueArenaReplayAblage`), und Replay (Host-Nutzlast `wendeArenaReplayAn` bzw. Runner-Option `gebucht`)
 * speist den Motor damit statt mit dem heutigen Spielstand.
 *
 *  1. Buchungsweg: der echte Apply (D1, dann D2) legt die Ablage nur fuer motor-gebuchte Seiten mit bestaetigtem
 *     Eingabe-Hash ab, nur fuer Spiele mit menschlich gefuehrtem Team, und die Arena-Basis-Route liest sie zurueck.
 *  2. Motor (Node): Hockey (Feldspiel), Showcase (Buehne) und Battlefield (Pod) -- Buchung, dann Spielstand veraendern,
 *     dann Replay mit Ablage == Buchung; Replay ohne Ablage weicht ab (der Test misst also wirklich etwas).
 */
import { describe, expect, it } from "vitest";

import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import {
  berechneAktuellenArenaEingabeHash,
  ensureMatchdayResolveSnapshot,
  markMatchdayResolveSnapshotAsBooked,
} from "@/lib/foundation/matchday-resolve-snapshot";
import { loadLocalLegacyLineupContext } from "@/lib/lineups/legacy-lineup-local-service";
import { APPLY_CONFIRM_TOKEN, LegacyMatchdayResultApplyService } from "@/lib/resolve/legacy-matchday-result-apply-service";
import { baueArenaReplayAblage, baueArenaReplayTeams, leseArenaReplayAntwort } from "@/lib/foundation/battle-arena/arena-replay-ablage";
import { ARENA_REPLAY_VERSION, type ArenaReplayDisziplin } from "@/lib/foundation/battle-arena/arena-replay-umschlag";
import { wendeArenaReplayAn } from "@/lib/foundation/battle-arena/arena-replay-nutzlast";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { bereiteFixturesVor, type ArenaFixtureInput, type BattlefieldPodFixtureInput } from "@/lib/battle/arena-headless-runner";
import { runArenaFixturesNode, runBattlefieldPodFixturesNode } from "@/lib/battle/arena-node-runner";
import { buildArenaMatchSeed, buildBattlefieldPodMatchSeed } from "@/lib/battle/arena-seed";
import { ermittleArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { rollMatchdayMutatorTraitsForSide } from "@/lib/lineups/legacy-lineup-modifiers";
import type { ArenaVorlaufRecord, GameState, InjuryEventRecord } from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

const SAVE_ID = "test-save";

function createInMemoryPersistence(gameState: GameState): PersistenceService {
  let save: PersistedSaveGame = {
    saveId: SAVE_ID,
    name: "Test Save",
    status: "active",
    createdAt: "2026-12-06T00:00:00.000Z",
    updatedAt: "2026-12-06T00:00:00.000Z",
    gameState: structuredClone(gameState),
  };
  // Nur die Methoden, die der Buchungsweg braucht (wie in arena-fluss-training-buchungsweg.test.ts).
  const service: Partial<PersistenceService> = {
    bootstrapSingleplayerSave() {
      return { save: structuredClone(save), createdFromSeed: false };
    },
    getActiveSave() {
      return structuredClone(save);
    },
    getSaveById(saveId) {
      return save.saveId === saveId ? structuredClone(save) : null;
    },
    saveSingleplayerState(saveId, nextGameState) {
      if (save.saveId !== saveId) throw new Error(`Unknown save ${saveId}`);
      save = { ...save, updatedAt: "2026-12-06T00:00:01.000Z", gameState: structuredClone(nextGameState) };
      return save;
    },
    activateSave(saveId) {
      return save.saveId === saveId ? structuredClone(save) : null;
    },
    listSaves() {
      return [{ saveId: save.saveId, name: save.name, status: save.status, createdAt: save.createdAt, updatedAt: save.updatedAt }];
    },
  };
  return service as PersistenceService;
}

function fuelleKaderAuf(gameState: GameState) {
  const contextResult = loadLocalLegacyLineupContext(
    { saveId: SAVE_ID, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId, teamId: gameState.teams[0]!.teamId },
    createInMemoryPersistence(gameState),
  );
  if (!contextResult.ok) throw new Error(contextResult.errors.join(" | "));
  const benoetigt =
    (contextResult.context.matchdayContract?.discipline1?.requiredPlayers ?? 0) +
    (contextResult.context.matchdayContract?.discipline2?.requiredPlayers ?? 0) +
    2;
  const vergeben = new Set(gameState.rosters.map((entry) => entry.playerId));
  const frei = gameState.players.filter((player) => !vergeben.has(player.id));
  let index = 0;
  for (const team of gameState.teams) {
    const fehlend = Math.max(0, benoetigt - gameState.rosters.filter((entry) => entry.teamId === team.teamId).length);
    for (let i = 0; i < fehlend; i += 1) {
      const player = frei[index++];
      if (!player) throw new Error("Zu wenige freie Spieler.");
      gameState.rosters.push({
        id: `test-replay-roster-${gameState.rosters.length}`,
        teamId: team.teamId,
        playerId: player.id,
        contractLength: 3,
        salary: Math.round(player.salaryDemand),
        upkeep: Math.round(player.salaryDemand),
        purchasePrice: Math.round(player.marketValue),
        currentValue: Math.round(player.marketValue),
        joinedSeasonId: gameState.season.id,
      });
    }
  }
}

/** 32 KI-Teams, Aufstellungen gesetzt, Spieltag vorberechnet (wie vor der Arena). */
function vorbereiteterStand(): GameState {
  const basis = createFreshSeasonOneGameState();
  fuelleKaderAuf(basis);
  basis.seasonState.teamControlSettings = Object.fromEntries(
    basis.teams.map((team) => [
      team.teamId,
      {
        ...(basis.seasonState.teamControlSettings ?? {})[team.teamId],
        teamId: team.teamId,
        controlMode: "ai" as const,
        aiLineupPreviewEnabled: true,
        aiLineupApplyEnabled: true,
        aiLineupAutoApplyEnabled: false,
        aiTransferPreviewEnabled: false,
        aiTransferAutoApplyEnabled: false,
        aiSellPreviewEnabled: false,
        aiSellAutoApplyEnabled: false,
        notes: null,
        strategyLock: null,
      },
    ]),
  );
  const scope = { saveId: SAVE_ID, seasonId: basis.season.id, matchdayId: basis.matchdayState.matchdayId };
  const vorbereitung = createInMemoryPersistence(basis);
  applyAiLegacyLineupBatchLocally({ ...scope, dryRun: false, includeWarningTeams: true, overwriteExisting: false }, vorbereitung);
  expect(ensureMatchdayResolveSnapshot(scope, vorbereitung)).not.toBeNull();
  return vorbereitung.getSaveById(SAVE_ID)!.gameState;
}

function scopeVon(gameState: GameState) {
  return { saveId: SAVE_ID, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId };
}

function disziplinenDesSpieltags(gameState: GameState) {
  const eintrag = gameState.seasonState.disciplineSchedule?.find((e) => e.matchdayId === gameState.matchdayState.matchdayId);
  return { d1: eintrag?.discipline1?.disciplineId ?? null, d2: eintrag?.discipline2?.disciplineId ?? null };
}

/** Setzt am Snapshot einen fertigen Vorlauf (wie `finishArenaVorlauf`) -- mit echtem oder absichtlich falschem Hash. */
function mitVorlauf(gameState: GameState, hashJeDisziplin: Record<string, string>): GameState {
  const scope = scopeVon(gameState);
  const vorlauf: ArenaVorlaufRecord = {
    ...scope,
    signature: "test",
    status: "ready",
    startedAt: "2026-12-06T00:00:00.000Z",
    finishedAt: "2026-12-06T00:00:01.000Z",
    versuch: 1,
    disziplinen: Object.fromEntries(Object.entries(hashJeDisziplin).map(([d, eingabeHash]) => [d, { status: "arena" as const, eingabeHash }])),
  };
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      matchdayResolveSnapshots: (gameState.seasonState.matchdayResolveSnapshots ?? []).map((r) => ({ ...r, arenaVorlauf: vorlauf })),
    },
  };
}

function machManuell(gameState: GameState, teamId: string): GameState {
  const settings = gameState.seasonState.teamControlSettings ?? {};
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      teamControlSettings: { ...settings, [teamId]: { ...settings[teamId]!, controlMode: "manual" as const } },
    },
  };
}

async function bucheSeite(persistence: PersistenceService, gameState: GameState, seite: "d1" | "d2", forceReplace = false) {
  const ergebnis = await new LegacyMatchdayResultApplyService(undefined, undefined, persistence).applyLegacyMatchdayResult({
    saveId: SAVE_ID,
    seasonId: gameState.season.id,
    matchdayId: gameState.matchdayState.matchdayId,
    source: "sqlite",
    execute: true,
    dryRun: false,
    confirm: APPLY_CONFIRM_TOKEN,
    forceReplace,
    commitThroughSide: seite,
  });
  expect(ergebnis.ok, JSON.stringify(ergebnis.ok ? null : ergebnis.blockingReasons)).toBe(true);
  return persistence.getSaveById(SAVE_ID)!.gameState;
}

/**
 * „Der Spielstand hat sich nach der Buchung bewegt“: Training hebt jedem Spieler der genannten Teams die Attribute um
 * `plus`, und je Team faellt der erste Kaderspieler heute verletzt aus (gebuchter Verletzungswurf -> 50 % im Motor).
 */
function spielstandBewegtSich(gameState: GameState, teamIds: readonly string[], plus = 9): GameState {
  const teams = new Set(teamIds);
  const imKader = new Set(gameState.rosters.filter((r) => teams.has(r.teamId)).map((r) => r.playerId));
  const players = gameState.players.map((player) => {
    if (!imKader.has(player.id) || !player.attributeSheetStats) return player;
    const sheet = { ...player.attributeSheetStats } as Record<string, unknown>;
    for (const [k, v] of Object.entries(sheet)) if (typeof v === "number" && k !== "height") sheet[k] = Math.min(99, v + plus);
    return { ...player, attributeSheetStats: sheet as typeof player.attributeSheetStats };
  });
  const matchdayId = gameState.matchdayState.matchdayId;
  const verletzt: InjuryEventRecord[] = teamIds.map((teamId) => {
    const playerId = gameState.rosters.find((r) => r.teamId === teamId)!.playerId;
    return {
      id: `test-verletzt-${teamId}`,
      saveId: SAVE_ID,
      seasonId: gameState.season.id,
      matchdayId,
      teamId,
      playerId,
      result: "injured",
    } as unknown as InjuryEventRecord;
  });
  return {
    ...gameState,
    players,
    seasonState: { ...gameState.seasonState, injuryEvents: [...(gameState.seasonState.injuryEvents ?? []), ...verletzt] },
  };
}

function ablageFuer(gameState: GameState, disciplineId: string, gruppen: string[][]): ArenaReplayDisziplin {
  return {
    version: ARENA_REPLAY_VERSION,
    disciplineId,
    side: "d1",
    eingabeHash: "test",
    gebuchtAm: "2026-12-06T00:00:00.000Z",
    gruppen,
    teams: baueArenaReplayTeams(gameState, scopeVon(gameState), disciplineId, gruppen.flat()),
  };
}

describe("Replay einer gebuchten Arena-Seite zeigt das gebuchte Spiel", () => {
  it("Buchungsweg: D1 und D2 legen ihre Team-Eingaben ab, nur mit bestaetigtem Hash und nur fuer Spiele mit Menschen", async () => {
    const vorbereitet = vorbereiteterStand();
    const scope = scopeVon(vorbereitet);
    const { d1, d2 } = disziplinenDesSpieltags(vorbereitet);
    expect(d1).not.toBeNull();
    expect(d2).not.toBeNull();
    const [fixture] = vorbereitet.seasonState.schedule.filter((f) => f.matchdayId === scope.matchdayId);
    expect(fixture).toBeDefined();
    const menschTeam = fixture!.homeTeamId;
    // D1 motor-gebucht (Vorlauf mit bestaetigtem Hash), D2 nicht (kein Vorlauf-Eintrag, z. B. PPS-Bruecke).
    const start = mitVorlauf(machManuell(vorbereitet, menschTeam), {
      [d1!]: berechneAktuellenArenaEingabeHash(vorbereitet, scope, d1!, {}),
    });

    const persistence = createInMemoryPersistence(start);
    const nachD1 = await bucheSeite(persistence, start, "d1");
    const record = nachD1.seasonState.matchdayResolveSnapshots?.[0];
    const ablageD1 = record?.arenaReplay?.[d1!];
    expect(ablageD1, "D1 abgelegt").toBeDefined();
    expect(ablageD1!.side).toBe("d1");
    expect(ablageD1!.gruppen).toEqual([[fixture!.homeTeamId, fixture!.awayTeamId]]);
    // Genau die Kader, die der gebuchte Lauf bekam (Stand VOR dem Apply).
    const verletzungsstand = ermittleArenaVerletzungsstand({ gameState: start, ...scope });
    expect(ablageD1!.teams[menschTeam]!.kader).toEqual(buildArenaTeam(start, menschTeam, undefined, verletzungsstand));
    // Nur Spiele mit Menschen: die anderen 31 Teams liegen nicht in der Ablage.
    expect(Object.keys(ablageD1!.teams).sort()).toEqual([fixture!.homeTeamId, fixture!.awayTeamId].sort());

    // D2: nicht motor-gebucht -> keine Ablage (die Arena zeigt dann den ehrlichen Hinweis); D1 bleibt stehen.
    const nachD2 = await bucheSeite(persistence, nachD1, "d2", true);
    const recordD2 = nachD2.seasonState.matchdayResolveSnapshots?.[0];
    expect(recordD2?.arenaReplay?.[d1!]).toEqual(ablageD1);
    expect(recordD2?.arenaReplay?.[d2!]).toBeUndefined();

    // Spielstand bewegt sich (Training, Verletzung) -- die Lese-Route liefert weiter die Buchung.
    const spaeter = spielstandBewegtSich(nachD2, [menschTeam]);
    expect(buildArenaTeam(spaeter, menschTeam, undefined, ermittleArenaVerletzungsstand({ gameState: spaeter, ...scope }))).not.toEqual(
      ablageD1!.teams[menschTeam]!.kader,
    );
    const antwort = leseArenaReplayAntwort(spaeter, scope, d1!, menschTeam);
    expect(antwort.status).toBe("da");
    expect(antwort.disziplin?.teams[menschTeam]?.kader).toEqual(ablageD1!.teams[menschTeam]!.kader);
    expect(leseArenaReplayAntwort(spaeter, scope, d2!, menschTeam).status).toBe("fehlt");
    // Eine alte Buchung ohne Ablage -> `fehlt`.
    const alt = { ...spaeter, seasonState: { ...spaeter.seasonState, matchdayResolveSnapshots: spaeter.seasonState.matchdayResolveSnapshots!.map((r) => ({ ...r, arenaReplay: null })) } };
    expect(leseArenaReplayAntwort(alt, scope, d1!, menschTeam).status).toBe("fehlt");
  }, 300_000);

  it("ohne Vorlauf oder ohne Mensch im Spiel wird nichts abgelegt; ein Re-Apply ersetzt die Ablage seiner Seite", () => {
    const vorbereitet = vorbereiteterStand();
    const scope = scopeVon(vorbereitet);
    const { d1 } = disziplinenDesSpieltags(vorbereitet);
    expect(baueArenaReplayAblage({ gameState: vorbereitet, scope, seiten: ["d1", "d2"], gebuchtAm: "x" })).toEqual({});
    const mitHash = mitVorlauf(vorbereitet, { [d1!]: berechneAktuellenArenaEingabeHash(vorbereitet, scope, d1!, {}) });
    // Nur KI-Teams: Standard legt nichts ab, `alleGruppen` (Messung) schon.
    expect(baueArenaReplayAblage({ gameState: mitHash, scope, seiten: ["d1"], gebuchtAm: "x" })).toEqual({});
    const alle = baueArenaReplayAblage({ gameState: mitHash, scope, seiten: ["d1"], gebuchtAm: "x", alleGruppen: true });
    expect(Object.keys(alle)).toEqual([d1]);
    // Weicht der Eingabe-Hash ab (Stand passt nicht zum gebuchten Lauf), wird nichts abgelegt.
    const falsch = mitVorlauf(vorbereitet, { [d1!]: "absichtlich-falscher-hash" });
    expect(baueArenaReplayAblage({ gameState: falsch, scope, seiten: ["d1"], gebuchtAm: "x", alleGruppen: true })).toEqual({});

    const booked = markMatchdayResolveSnapshotAsBooked({
      gameState: mitHash,
      scope,
      preview: (mitHash.seasonState.matchdayResolveSnapshots![0]!.payload as { preview: never }).preview,
      matchdayResultId: "r",
      bookedAt: "x",
      arenaReplay: alle,
      arenaReplaySeiten: ["d1"],
    });
    expect(booked.seasonState.matchdayResolveSnapshots![0]!.arenaReplay?.[d1!]).toBeDefined();
    const ersetzt = markMatchdayResolveSnapshotAsBooked({
      gameState: booked,
      scope,
      preview: (mitHash.seasonState.matchdayResolveSnapshots![0]!.payload as { preview: never }).preview,
      matchdayResultId: "r",
      bookedAt: "y",
      arenaReplay: {},
      arenaReplaySeiten: ["d1"],
    });
    expect(ersetzt.seasonState.matchdayResolveSnapshots![0]!.arenaReplay).toBeUndefined();
  }, 300_000);

  it("Motor: Hockey, Showcase und Battlefield-Pod -- Replay mit Ablage == Buchung, ohne Ablage anders", async () => {
    const start = vorbereiteterStand();
    const scope = scopeVon(start);
    const teams = start.teams.map((t) => t.teamId).filter((id) => start.rosters.some((r) => r.teamId === id));
    const mutatoren = (disziplin: string) =>
      rollMatchdayMutatorTraitsForSide({ ...scope, disciplineSide: "d1", disciplineId: disziplin }).filter(Boolean);

    for (const disziplin of ["hockey", "showcase"]) {
      const fixtures: ArenaFixtureInput[] = [
        {
          homeTeamId: teams[0]!,
          awayTeamId: teams[1]!,
          seed: buildArenaMatchSeed({ ...scope, disciplineId: disziplin, homeTeamId: teams[0]!, awayTeamId: teams[1]! }),
        },
      ];
      const lauf = (gameState: GameState, gebucht?: ArenaReplayDisziplin) =>
        runArenaFixturesNode(gameState, fixtures, disziplin, {
          mutatoren: mutatoren(disziplin),
          verletzungsstand: ermittleArenaVerletzungsstand({ gameState, ...scope }),
          ...(gebucht ? { gebucht } : {}),
        });
      const gebuchtesSpiel = await lauf(start);
      const ablage = ablageFuer(start, disziplin, [[teams[0]!, teams[1]!]]);
      const spaeter = spielstandBewegtSich(start, [teams[0]!]);

      const heute = await lauf(spaeter);
      expect(heute, `${disziplin}: ohne Ablage rechnet das Replay ein anderes Spiel`).not.toEqual(gebuchtesSpiel);
      const replay = await lauf(spaeter, ablage);
      expect(replay, `${disziplin}: Replay mit Ablage == Buchung`).toEqual(gebuchtesSpiel);

      // Die Host-Nutzlast (`wendeArenaReplayAn`) liefert dem Motor dieselben Eingaben wie der gebuchte Runner-Lauf.
      const gebuchteEingaben = bereiteFixturesVor(start, fixtures, undefined, disziplin, ermittleArenaVerletzungsstand({ gameState: start, ...scope }))[0]!;
      const host = wendeArenaReplayAn(
        {
          heim: buildArenaTeam(spaeter, teams[0]!),
          gast: buildArenaTeam(spaeter, teams[1]!),
          aufstellung: {},
          miniDmFfaTeams: null,
          miniDmFfaAufstellung: null,
          battlefieldPod: null,
          bahnPodByDisciplineId: null,
        },
        { replay: ablage, disciplineId: disziplin, heimTeamId: teams[0]!, gastTeamId: teams[1]!, podTeamIds: {} },
      );
      expect(host.angewendet).toBe(true);
      expect(host.teile.heim).toEqual(gebuchteEingaben.heim);
      expect(host.teile.gast).toEqual(gebuchteEingaben.gast);
      expect(host.teile.aufstellung).toEqual(gebuchteEingaben.aufstellung);
      // Andere Disziplin: keine Ueberlagerung.
      expect(wendeArenaReplayAn(host.teile, { replay: ablage, disciplineId: "tennis", heimTeamId: teams[0]!, gastTeamId: teams[1]!, podTeamIds: {} }).angewendet).toBe(false);
    }

    // Pod: Battlefield, eine Vierergruppe.
    const podTeams = [teams[0]!, teams[1]!, teams[2]!, teams[3]!] as [string, string, string, string];
    const pods: BattlefieldPodFixtureInput[] = [
      { podId: "pod-test", teamIds: podTeams, seed: buildBattlefieldPodMatchSeed({ ...scope, podId: "pod-test" }) },
    ];
    const podLauf = (gameState: GameState, gebucht?: ArenaReplayDisziplin) =>
      runBattlefieldPodFixturesNode(gameState, pods, {
        mutatoren: mutatoren("battlefield"),
        k: 4,
        verletzungsstand: ermittleArenaVerletzungsstand({ gameState, ...scope }),
        ...(gebucht ? { gebucht } : {}),
      });
    const gebuchterPod = await podLauf(start);
    expect(gebuchterPod[0]).not.toBeNull();
    const podAblage = ablageFuer(start, "battlefield", [[...podTeams]]);
    const spaeter = spielstandBewegtSich(start, [podTeams[0], podTeams[1]]);
    expect(await podLauf(spaeter), "Pod: ohne Ablage anders").not.toEqual(gebuchterPod);
    expect(await podLauf(spaeter, podAblage), "Pod: Replay mit Ablage == Buchung").toEqual(gebuchterPod);
    // Ablage einer anderen Gruppe deckt diesen Pod nicht -> kein halbes Ueberlagern.
    const fremd = ablageFuer(start, "battlefield", [[teams[4]!, teams[5]!, teams[6]!, teams[7]!]]);
    expect(await podLauf(spaeter, fremd)).toEqual(await podLauf(spaeter));
  }, 600_000);
});
