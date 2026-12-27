import { describe, expect, it } from "vitest";
import identitaeten from "@/data/source/team-identities.json";
import type { GameState, TeamBoardConfidenceRecord, TeamIdentity } from "@/lib/data/olyDataTypes";
import {
  buildTeamGeneralManagerAssignments,
  getTeamGeneralManagerProfile,
  resolveGmInfluencePct,
  withNormalizedTeamGeneralManagers,
} from "@/lib/foundation/team-general-managers";
import { withNormalizedTeamIdentityOverrides } from "@/lib/foundation/team-identity-settings";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { stempleManagerKarussellNeuesSpiel } from "@/lib/resolve/manager-karussell";
import { bewerteManagerStuehle, managerKarussellNachSpieltag, wechsleManager } from "@/lib/season/manager-karussell";

const reihen = identitaeten as unknown as TeamIdentity[];
const MENSCH = reihen[0]!.teamId;
const spieltage = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);

/** 40 Klubs, einer davon vom Menschen geführt. `rang` = Tabellenplatz = Saisonziel, außer für die Krisen-Klubs. */
function spielstand(krise: string[] = [], mitStempel = true): GameState {
  const teams = reihen.map((i) => ({
    teamId: i.teamId,
    name: i.teamId,
    shortCode: i.teamId,
    humanControlled: i.teamId === MENSCH,
    cash: krise.includes(i.teamId) ? -5 : 20,
  }));
  const standings = Object.fromEntries(teams.map((t) => [t.teamId, { points: 10, rank: krise.includes(t.teamId) ? 19 : 5 }]));
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: spieltage },
    teams,
    teamIdentities: reihen,
    transferHistory: [],
    seasonState: {
      seasonId: "season-1",
      standings,
      matchdayResults: [],
      disciplineResults: [],
      teamSeasonObjectives: teams.map((t) => ({
        seasonId: "season-1",
        teamId: t.teamId,
        objectiveId: "expectation-rank",
        targetValue: "Top 5",
      })),
      teamControlSettings: Object.fromEntries(
        teams.map((t) => [t.teamId, { teamId: t.teamId, controlMode: t.humanControlled ? "manual" : "ai", ownerId: t.humanControlled ? "user_local" : "ai" }]),
      ),
    },
  } as unknown as GameState;
  const gestempelt = mitStempel ? stempleManagerKarussellNeuesSpiel(roh) : roh;
  return withNormalizedTeamGeneralManagers(withNormalizedTeamIdentityOverrides(gestempelt), { saveId: "probe" });
}

const krisenKlubs = reihen.slice(0, 8).map((i) => i.teamId);
const abschluss = (gs: GameState, spieltag: number) =>
  managerKarussellNachSpieltag(gs, { saveId: "probe", matchdayId: `md-${spieltag}`, gewertet: spieltag, naechster: spieltag < 20 ? spieltag + 1 : null });

describe("Manager-Karussell", () => {
  it("Einfluss: mit Regel 30 bis 50 %, ohne Regel wie bisher 20 bis 50 %", () => {
    const i = (boardConfidence: number) => ({ boardConfidence }) as TeamIdentity;
    expect(resolveGmInfluencePct(i(1), false, true)).toBe(30);
    expect(resolveGmInfluencePct(i(10), false, true)).toBe(50);
    expect(resolveGmInfluencePct(i(1), false)).toBe(23);
    expect(resolveGmInfluencePct(i(10), false)).toBe(50);
    const assignments = Object.values(spielstand().seasonState.teamGeneralManagers!);
    expect(Math.min(...assignments.map((a) => a.influencePct))).toBeGreaterThanOrEqual(30);
    expect(Math.max(...assignments.map((a) => a.influencePct))).toBeLessThanOrEqual(50);
  });

  it("Anlass: nur KI-Klubs mit Grund, der Mensch nie", () => {
    const stuehle = bewerteManagerStuehle(spielstand(krisenKlubs), 8);
    expect(stuehle.map((s) => s.teamId).sort()).toEqual(krisenKlubs.filter((id) => id !== MENSCH).sort());
    expect(bewerteManagerStuehle(spielstand(), 8)).toEqual([]);
  });

  it("vor Spieltag 5, am letzten Spieltag und ohne Stempel passiert nichts", () => {
    const gs = spielstand(krisenKlubs);
    expect(abschluss(gs, 4)).toBe(gs);
    expect(abschluss(gs, 20)).toBe(gs);
    const alt = spielstand(krisenKlubs, false);
    expect(abschluss(alt, 8)).toBe(alt);
  });

  it("keine Welle: höchstens einer je Spieltag, 5 je Saisonmitte, einer je Klub", () => {
    let gs = spielstand(reihen.map((i) => i.teamId));
    for (let s = 5; s <= 19; s += 1) {
      const vorher = gs.seasonState.managerWechsel?.length ?? 0;
      gs = abschluss(gs, s);
      expect((gs.seasonState.managerWechsel?.length ?? 0) - vorher).toBeLessThanOrEqual(1);
      expect(abschluss(gs, s)).toBe(gs);
    }
    const wechsel = gs.seasonState.managerWechsel!;
    expect(wechsel).toHaveLength(5);
    expect(new Set(wechsel.map((w) => w.teamId)).size).toBe(5);
    expect(wechsel.some((w) => w.teamId === MENSCH)).toBe(false);
  });

  it("wer in dieser Saison gehen musste, übernimmt in derselben Saison keinen anderen Klub", () => {
    let gs = spielstand(reihen.map((i) => i.teamId));
    for (let s = 5; s <= 19; s += 1) gs = abschluss(gs, s);
    const wechsel = gs.seasonState.managerWechsel!;
    const entlassen = new Set(wechsel.map((w) => w.alterGmId));
    expect(wechsel.filter((w) => entlassen.has(w.neuerGmId))).toEqual([]);
  });

  it("der Nachfolger hat einen anderen Stil und prägt Kaderziel, Identität und Strategie neu", () => {
    const basis = spielstand(krisenKlubs);
    const teamId = krisenKlubs[1]!;
    const mitProfil: GameState = {
      ...basis,
      seasonState: { ...basis.seasonState, teamStrategyProfiles: { [teamId]: getTeamStrategyProfile(basis, teamId)! } },
    };
    const vorher = mitProfil.seasonState.teamGeneralManagers![teamId]!;
    const gs = wechsleManager(mitProfil, { teamId, matchdayId: "md-8", spieltag: 8, grund: "board_objective_missed" });
    const neu = gs.seasonState.teamGeneralManagers![teamId]!;
    expect(neu.gmId).not.toBe(vorher.gmId);
    expect(neu.previousGmId).toBe(vorher.gmId);
    expect(getTeamGeneralManagerProfile(neu.gmId)!.archetype).not.toBe(getTeamGeneralManagerProfile(vorher.gmId)!.archetype);
    const identitaet = gs.teamIdentities.find((i) => i.teamId === teamId)!;
    expect(identitaet.sourceNote).toContain(`gm:${neu.gmId}`);
    expect(identitaet.sourceNote).not.toContain(`gm:${vorher.gmId}`);
    const profil = getTeamStrategyProfile(gs, teamId)!;
    expect(profil.strategyVersion).toContain(`+gm-v2:${neu.gmId}`);
    expect(profil.strategyVersion).not.toContain(vorher.gmId);
    expect(profil.bias).not.toEqual(getTeamStrategyProfile(mitProfil, teamId)!.bias);
    // Das Kaderziel wandert nie gegen die Richtung des neuen Kaderwunsches.
    const schritt = getTeamGeneralManagerProfile(neu.gmId)!.playerOptDelta - getTeamGeneralManagerProfile(vorher.gmId)!.playerOptDelta;
    const unterschied = profil.rosterOptTarget! - mitProfil.seasonState.teamStrategyProfiles![teamId]!.rosterOptTarget!;
    expect(unterschied * schritt).toBeGreaterThanOrEqual(0);
    if (schritt === 0) expect(unterschied).toBe(0);
    // Erneutes Laden stapelt nichts und behält Wechsel, Grund und Spieltag.
    const geladen = withNormalizedTeamGeneralManagers(withNormalizedTeamIdentityOverrides(gs), { saveId: "probe" });
    expect(geladen.seasonState.teamGeneralManagers![teamId]).toEqual(neu);
    expect(geladen.teamIdentities.find((i) => i.teamId === teamId)).toEqual(identitaet);
    expect(getTeamStrategyProfile(geladen, teamId)!.bias).toEqual(profil.bias);
  });

  it("Saisonstart: Mitte und Start zusammen höchstens 8 von 40, die Wechsel landen einmal in der Liste", () => {
    const gs = spielstand();
    const krise = Object.fromEntries(
      gs.teams.map((t) => [t.teamId, { teamId: t.teamId, value: 1, pressure: 10 } as unknown as TeamBoardConfidenceRecord]),
    );
    const bisher = [1, 2, 3].map((n) => ({
      seasonId: "season-1",
      matchdayId: `md-${n + 5}`,
      spieltag: n + 5,
      teamId: reihen[n]!.teamId,
      alterGmId: "x",
      neuerGmId: "y",
      grund: null,
    }));
    const bauen = (wechsel: typeof bisher | null) =>
      buildTeamGeneralManagerAssignments(gs.teams, "season-2", gs.seasonState.teamGeneralManagers, gs.teamIdentities, krise, [], null, gs.seasonState.teamControlSettings, wechsel ? { wechsel } : null);
    const neu = (a: ReturnType<typeof bauen>) => Object.values(a).filter((x) => x.source === "board_replacement").length;
    expect(neu(bauen(null))).toBe(39);
    expect(neu(bauen([]))).toBe(8);
    expect(neu(bauen(bisher))).toBe(5);

    const naechste = { ...gs, season: { ...gs.season, id: "season-2" }, seasonState: { ...gs.seasonState, seasonId: "season-2", boardConfidence: krise } } as GameState;
    const geladen = withNormalizedTeamGeneralManagers(naechste, { saveId: "probe" });
    expect(geladen.seasonState.managerWechsel).toHaveLength(8);
    expect(geladen.seasonState.managerWechsel!.every((w) => w.matchdayId === null && w.seasonId === "season-2")).toBe(true);
    expect(withNormalizedTeamGeneralManagers(geladen, { saveId: "probe" }).seasonState.managerWechsel).toHaveLength(8);
  });
});
