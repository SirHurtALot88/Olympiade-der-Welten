/**
 * A8 (26.12.): beim Saisonwechsel wurden die neuen Sponsorangebote VOR dem Geldregel-Stempel der neuen Saison erzeugt und hatten darum keine
 * Vertragsform; die Geldregel zahlte dann zu viel TV-Geld. Dazu Regel `geldPlanKosten`: Praemien und Nebenkosten im Plan ab Saison 2.
 */
import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleGeldPlanKosten } from "@/lib/resolve/geld-plan-kosten";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleGeldVerteilungNeuesSpiel } from "@/lib/resolve/geld-verteilung";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { stempleSponsorTreueNeuesSpiel } from "@/lib/resolve/sponsor-treue";
import { stempleSponsorVertragsformNeuesSpiel } from "@/lib/resolve/sponsor-vertragsform";
import { applyPreSeasonNextSeasonSetup, buildPreSeasonWorkflowPreview } from "@/lib/season/preseason-workflow-service";
import { geldNebenkostenDerSaison } from "@/lib/sponsors/geld-plan-nebenkosten";
import { GELD_REST, berechneGeldRest } from "@/lib/sponsors/geld-rest-modell";
import { berechneGeldRestStand } from "@/lib/sponsors/geld-rest-spielstand";

vi.setConfig({ testTimeout: 240_000 });

function spielstand(): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  for (const t of gs.teams) {
    t.cash = 40;
    t.humanControlled = false;
  }
  return stempleSponsorVertragsformNeuesSpiel(
    stempleGeldRestNeuesSpiel(
      stempleSponsorTreueNeuesSpiel(
        stempleSponsorOhneRangNeuesSpiel(
          stempleGeldVerteilungNeuesSpiel(
            stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs))))),
          ),
        ),
      ),
    ),
  );
}

/** Zwei gebuchte Spieltage: das verlangt der Saisonwechsel fuer seinen Rueckblick. */
function abgeschlossen(gs: GameState): GameState {
  const saison = gs.seasonState.seasonId;
  const [a, b] = gs.teams.map((t) => t.teamId) as [string, string];
  const [pa, pb] = [a, b].map((id) => gs.rosters.find((r) => r.teamId === id)!);
  const md = ["md-1", "md-2"];
  const zeit = "2026-12-26T00:00:00.000Z";
  const je = <T,>(f: (matchdayId: string, i: number) => T) => md.map(f) as never;
  return {
    ...gs,
    gamePhase: "season_review",
    season: { ...gs.season, matchdayIds: md, currentMatchday: 2 },
    seasonState: {
      ...gs.seasonState,
      schedule: [{ id: "fixture-1", homeTeamId: a, awayTeamId: b, matchdayId: "md-1", status: "resolved" }] as never,
      standings: Object.fromEntries(gs.teams.map((t, i) => [t.teamId, { points: 40 - i, rank: i + 1 }])),
      standingsApplyLogs: je((m, i) => ({ id: `s${i}`, saveId: "save-a8", seasonId: saison, matchdayId: m, action: "apply", payload: { idempotencyKey: `s${i}`, totalTeams: gs.teams.length, appliedTeams: gs.teams.length, tieGroupsCount: 0, previewWarningsCount: 0 }, createdAt: zeit })),
      cashPrizeApplyLogs: je((m, i) => ({ id: `c${i}`, saveId: "save-a8", seasonId: saison, matchdayId: m, action: "apply", payload: { idempotencyKey: `c${i}`, totalTeams: gs.teams.length, appliedTeams: gs.teams.length, totalPrizeMoney: 10 }, createdAt: zeit })),
      matchdayResults: je((m, i) => ({ id: `r${i}`, saveId: "save-a8", seasonId: saison, matchdayId: m, status: "preview_applied", sourceVersion: "test", teamsTotal: 2, teamsReady: 2, teamsUnderfilled: 0, teamsMissingLineup: 0, teamsInvalidLineup: 0, teamsMissingScoreCoverage: 0, warningsCount: 0, createdAt: zeit, updatedAt: zeit })),
      disciplineResults: je((_m, i) => ({ id: `d${i}`, matchdayResultId: `r${i}`, teamId: i === 0 ? a : b, disciplineId: "tdm", disciplineSide: "d1", rank: i + 1, baseScore: 20, totalScore: 24, readinessStatus: "ready", warnings: [], createdAt: zeit })),
      playerDisciplinePerformances: je((_m, i) => ({ id: `p${i}`, matchdayResultId: `r${i}`, teamId: i === 0 ? a : b, playerId: (i === 0 ? pa : pb)!.playerId, activePlayerId: (i === 0 ? pa : pb)!.id, disciplineId: "tdm", disciplineSide: "d1", slotIndex: 0, baseValue: 30, finalPlayerScore: 40, scoreContribution: 12, rankInTeam: 1, rankInDiscipline: i + 1, isTop10: true, isMvpCandidate: i === 0, storyWeight: null, createdAt: zeit })),
    },
    matchdayState: { matchdayId: "md-2", status: "resolved", pendingTeamIds: [], resolvedFixtureIds: ["fixture-1"] },
  };
}

async function wechsle(gameState: GameState): Promise<GameState> {
  const quelle: PersistedSaveGame = { saveId: "save-a8", name: "A8", status: "active", createdAt: "2026-12-26T00:00:00.000Z", updatedAt: "2026-12-26T00:00:00.000Z", gameState };
  const gespeichert = vi.fn((saveId: string, naechster: GameState) => ({ ...quelle, saveId, gameState: naechster }));
  const persistence = {
    bootstrapSingleplayerSave: vi.fn(() => ({ save: quelle, createdFromSeed: false })),
    getActiveSave: vi.fn(() => quelle),
    getSaveById: vi.fn(() => quelle),
    saveSingleplayerState: gespeichert,
  } as unknown as PersistenceService;
  const vorschau = await buildPreSeasonWorkflowPreview(quelle, persistence);
  const token = vorschau.steps.find((s) => s.stepId === "next_season_setup")?.confirmToken;
  const ergebnis = await applyPreSeasonNextSeasonSetup(quelle, token, persistence);
  expect(ergebnis.blockingReasons).toEqual([]);
  return gespeichert.mock.calls.at(-1)![1];
}

describe("Saisonwechsel: Sponsorangebote und Geldplan", () => {
  it("die Angebote und KI-Vertraege der neuen Saison haben eine Vertragsform", async () => {
    const neu = await wechsle(abgeschlossen(spielstand()));
    const saison = neu.seasonState.seasonId;
    expect(saison).toBe("season-2");
    const angebote = Object.values(neu.seasonState.sponsorOffersByTeamId ?? {}).flat().filter((o) => o.seasonId === saison);
    expect(angebote.length).toBeGreaterThan(0);
    expect(angebote.filter((o) => !o.sponsorSterne?.form)).toEqual([]);
    const vertraege = Object.values(neu.seasonState.sponsorContractsByTeamId ?? {});
    expect(vertraege.length).toBe(neu.teams.length);
    expect(vertraege.filter((v) => !v.sponsorTopf?.sterne?.form)).toEqual([]);
    expect(neu.seasonState.geldPlanKosten?.wechsel.at(-1)?.format).toBe("neu");
  });

  it("Geldplan ab Saison 2: gemessene Vorstandspraemie und Nebenkosten im Soll; Saison 1 und Rueckweg wie bisher", async () => {
    const neu = await wechsle(abgeschlossen(spielstand()));
    const mit = berechneGeldRestStand(neu)!;
    const alt: GameState = { ...neu, seasonState: { ...neu.seasonState, geldPlanKosten: { seasonId: neu.seasonState.seasonId, wechsel: [{ ab: null, format: "alt" }] } } };
    const ohne = berechneGeldRestStand(alt)!;
    const klubs = neu.teams.length / 2;
    const weniger = klubs * (GELD_REST.vorstandPraemieJeTeam[1] - GELD_REST.vorstandPraemieFolgeJeTeam[1]) + klubs * (GELD_REST.vorstandPraemieJeTeam[2] - GELD_REST.vorstandPraemieFolgeJeTeam[2]);
    expect(ohne.planEigen[1] + ohne.planEigen[2] - mit.planEigen[1] - mit.planEigen[2]).toBeCloseTo(weniger, 0);
    const saison1 = berechneGeldRestStand(stempleGeldPlanKosten(spielstand()), { nebenkostenVorher: 100 })!;
    expect(saison1.nebenkosten).toBeUndefined();
  });

  it("Kartenstrafe, die der Spieler zahlt, senkt nach dem Saisonwechsel das Soll um genau diesen Betrag (Klub zahlt: nichts)", async () => {
    const mitStrafe = (z: "klub" | "spieler") => {
      const gs = abgeschlossen(spielstand());
      const saison = gs.seasonState.seasonId;
      const teamId = gs.teams[0]!.teamId;
      gs.seasonState.kartenStrafenStand = {
        strafen: [{ s: saison, m: "md-1", d: "tdm", t: teamId, p: gs.rosters.find((r) => r.teamId === teamId)!.playerId, art: "rot", c: 500, z }],
        topf: [{ s: saison, m: "md-1", t: teamId, c: 500 }],
      };
      return gs;
    };
    const klub = (await wechsle(mitStrafe("klub"))).seasonState.geldRestStand!;
    const spieler = (await wechsle(mitStrafe("spieler"))).seasonState.geldRestStand!;
    expect((spieler.nebenkosten ?? 0) - (klub.nebenkosten ?? 0)).toBeCloseTo(-5, 5);
  });

  it("Nebenkosten stehen ganz im Soll (nicht in Grundlinie oder Bremse)", () => {
    const liga = { klubs: 16, kosten: 1000, kassen: 500, planEigen: 100, tvAlt: 2, festAlt: 1 };
    const ohne = berechneGeldRest({ faktor: 1, liga: { 1: liga, 2: liga } });
    const mit = berechneGeldRest({ faktor: 1, liga: { 1: liga, 2: liga }, nebenkosten: 120 });
    expect(mit.sollJeLiga[1] + mit.sollJeLiga[2] - ohne.sollJeLiga[1] - ohne.sollJeLiga[2]).toBeCloseTo(120, 0);
    expect(ohne.nebenkosten).toBeUndefined();
  });

  it("gezaehlt werden Bankzinsen, Wartung und Behandlung; Zinsen an einen Klub bleiben im Spiel", () => {
    const gs = spielstand();
    const saison = gs.seasonState.seasonId;
    const [a, b] = gs.teams.map((t) => t.teamId) as [string, string];
    const mit: GameState = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        loans: [{ loanId: "bank", lenderType: "bank" }, { loanId: "klub", lenderType: "team", lenderTeamId: b }] as never,
        facilityEvents: [{ eventId: "w", source: "manual_facility_maintenance", teamId: a, facilityId: "fan_shop", seasonId: saison, cost: 4, previousLevel: 1, nextLevel: 1, timestamp: "2026-12-26T00:00:00.000Z" }] as never,
        spieltagFinanzen: [
          {
            seasonId: saison, matchdayId: "md-1", teamId: a, matchdayIndex: 1, matchdayCount: 20, gehalt: 0, sponsorBasis: 0, gebaeudeEinnahme: 0, gebaeudeUnterhalt: 0, cashDelta: -12,
            createdAt: "2026-12-26T00:00:00.000Z", kreditZins: -10, leidenBehandlung: -2,
            kredit: [{ loanId: "bank", zins: 7, tilgung: 0 }, { loanId: "klub", zins: 3, tilgung: 0 }],
          },
        ] as never,
      },
    };
    expect(geldNebenkostenDerSaison(mit, saison)).toBeCloseTo(4 + 2 + 7, 5);
  });
});
