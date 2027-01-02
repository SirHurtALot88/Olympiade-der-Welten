import { describe, expect, it, vi } from "vitest";

process.env.OLY_GELD_KREISLAUF = "alt";

import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import {
  fensterFuerSpieltag,
  gespraechImFenster,
  SPIELER_TISCH,
  spielerTischRunde as rechne,
  type SpielerTischStand,
  type SpielerTischUrteil,
} from "@/lib/contracts/spieler-tisch-kern";
import {
  SPIELER_TISCH_TEIL,
  interessentenFuer,
  spielerTischBieten,
  spielerTischEinZug,
  spielerTischLesen,
} from "@/lib/contracts/spieler-tisch";
import { verteileJahresgehalt } from "@/lib/market/contract-shape-weights";
import { tischAnsicht } from "@/lib/contracts/spieler-tisch-ansicht";
import { erwarteteRolleImTeam } from "@/lib/contracts/tisch-vertragspunkte";
import * as renewal from "@/lib/contracts/contract-renewal-service";
import { previewContractRenewalAction } from "@/lib/contracts/contract-renewal-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

function createTeam(partial?: Partial<Team>): Team {
  return {
    teamId: partial?.teamId ?? "A-A",
    shortCode: partial?.shortCode ?? "A-A",
    name: partial?.name ?? "Armageddon Aftermath",
    budget: partial?.budget ?? 100,
    cash: partial?.cash ?? 100,
    identityId: partial?.identityId ?? "A-A",
    humanControlled: partial?.humanControlled ?? false,
    rosterLimit: partial?.rosterLimit ?? 12,
    logoPath: partial?.logoPath ?? null,
  };
}

function createPlayer(id: string, partial?: Partial<Player>): Player {
  return {
    id,
    name: partial?.name ?? id,
    rating: partial?.rating ?? 70,
    marketValue: partial?.marketValue ?? 45,
    salaryDemand: partial?.salaryDemand ?? 7,
    displayMarketValue: partial?.displayMarketValue ?? partial?.marketValue ?? 45,
    displaySalary: partial?.displaySalary ?? partial?.salaryDemand ?? 7,
    cost: partial?.cost,
    upkeepBase: partial?.upkeepBase,
    className: partial?.className ?? "Hero",
    race: partial?.race ?? "Human",
    alignment: partial?.alignment ?? "N",
    gender: partial?.gender ?? "f",
    referenceClass: partial?.referenceClass ?? null,
    imageSource: partial?.imageSource ?? null,
    bracketLabel: partial?.bracketLabel ?? null,
    subclasses: partial?.subclasses ?? [],
    traitsPositive: partial?.traitsPositive ?? [],
    traitsNegative: partial?.traitsNegative ?? [],
    coreStats: partial?.coreStats ?? { pow: 40, spe: 40, men: 40, soc: 40 },
    preferredDisciplineIds: partial?.preferredDisciplineIds ?? [],
    disciplineRatings: partial?.disciplineRatings ?? { climb: 70, chess: 65 },
    disciplineTierCounts:
      partial?.disciplineTierCounts ?? {
        above20: 2,
        above40: 2,
        above60: 2,
        above80: 0,
      },
    flavorEn: partial?.flavorEn ?? "",
    flavorDe: partial?.flavorDe ?? "",
    fatigue: partial?.fatigue ?? 0,
    form: partial?.form ?? 0,
    potential: partial?.potential ?? 0,
    portraitPath: partial?.portraitPath ?? null,
    portraitUrl: partial?.portraitUrl ?? null,
    attributeSheetStats: partial?.attributeSheetStats,
    attributeSheetRatings: partial?.attributeSheetRatings,
    currentXP: partial?.currentXP,
    spentXP: partial?.spentXP,
    lifetimeXP: partial?.lifetimeXP,
  };
}

function createRosterEntry(playerId: string, partial?: Partial<RosterEntry>): RosterEntry {
  return {
    id: partial?.id ?? `roster:${partial?.teamId ?? "A-A"}:${playerId}`,
    teamId: partial?.teamId ?? "A-A",
    playerId,
    contractLength: partial?.contractLength ?? 2,
    contractStatus: partial?.contractStatus,
    salary: partial?.salary ?? 7,
    upkeep: partial?.upkeep ?? partial?.salary ?? 7,
    purchasePrice: partial?.purchasePrice ?? 45,
    currentValue: partial?.currentValue ?? 45,
    joinedSeasonId: partial?.joinedSeasonId ?? "season-1",
  };
}

function createGameState(input?: {
  teams?: Team[];
  players?: Player[];
  rosters?: RosterEntry[];
}): GameState {
  const teams = input?.teams ?? [createTeam()];
  return {
    gamePhase: "season_end_management",
    season: {
      id: "season-2",
      name: "Season 2",
      year: 2026,
      currentMatchday: 10,
      matchdayIds: ["matchday-1"],
    },
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: Object.fromEntries(teams.map((team) => [team.teamId, { points: 0 }])),
      teamControlSettings: Object.fromEntries(
        teams.map((team) => [
          team.teamId,
          {
            teamId: team.teamId,
            controlMode: team.humanControlled ? "manual" : "ai",
            ownerId: team.humanControlled ? "user_local" : "ai",
            ownerSlot: team.humanControlled ? "user" : "ai",
            displayLabel: team.shortCode,
            aiLineupPreviewEnabled: !team.humanControlled,
            aiLineupApplyEnabled: false,
            aiLineupAutoApplyEnabled: false,
            aiTransferPreviewEnabled: !team.humanControlled,
            aiTransferAutoApplyEnabled: false,
            aiSellPreviewEnabled: !team.humanControlled,
            aiSellAutoApplyEnabled: false,
          },
        ]),
      ),
    },
    matchdayState: {
      matchdayId: "matchday-1",
      status: "resolved",
      pendingTeamIds: [],
      resolvedFixtureIds: [],
    },
    teams,
    teamIdentities: [],
    players: input?.players ?? [],
    disciplines: [],
    rosters: input?.rosters ?? [],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerProgressionEvents: [],
    logs: [],
    mappingReport: {
      mappingSource: "",
      teamSource: "",
      generatedAt: "",
      processedMappingRows: 0,
      importedPlayerCount: input?.players?.length ?? 0,
      matchedRosterCount: input?.rosters?.length ?? 0,
      teamCount: teams.length,
      unmappedPlayers: [],
      teamsWithoutPlayers: [],
      mappingRowsWithoutPlayerMatch: [],
      duplicateMappedPlayers: [],
      unknownTeamCodes: [],
      duplicateTeamCodes: [],
      warnings: [],
    },
  };
}

const urteil = (u: Partial<SpielerTischUrteil> = {}): SpielerTischUrteil => ({
  forderung: 10,
  verdikt: "counter_money",
  gegenGehalt: 10,
  neinSatz: null,
  zuWenig: false,
  mindestLaufzeit: null,
  ...u,
});
const frisch = () => gespraechImFenster(null, "season-2", "herbst").stand;
const runde = (stand: SpielerTischStand, gehalt: number, u: Partial<SpielerTischUrteil> = {}, extra: { paket?: string; interessenten?: { teamId: string; name: string; gehalt: number }[] } = {}) =>
  rechne({ stand, angebot: { gehalt, laufzeit: 2, rolle: null, paket: extra.paket ?? "p" }, urteil: urteil(u), interessenten: extra.interessenten ?? [], spieltag: 5 });

describe("Spieler-Tisch: Rechnung", () => {
  it("Fenster nach Spieltag", () => {
    expect([1, 9, 10, 11, 12, 19].map((t) => fensterFuerSpieltag(t, false))).toEqual(["herbst", "herbst", "winter", "winter", "fruehjahr", "fruehjahr"]);
    expect(fensterFuerSpieltag(5, true)).toBe("sommer");
  });

  it("die genannte Forderung gilt: er sagt dazu ja und verlangt nie mehr", () => {
    const eins = runde(frisch(), 8, { gegenGehalt: 9.4 });
    expect([eins.antwort, eins.verlangt, eins.stand.geduld]).toEqual(["gegen", 9.4, SPIELER_TISCH.geduld - 1]);
    const zwei = runde(eins.stand, 9.4, { forderung: 11, gegenGehalt: 9.9 });
    expect([zwei.antwort, zwei.verlangt]).toEqual(["zusage", 9.4]);
  });

  it("ein gesenktes Angebot kostet doppelt, bei Geduld 0 ist Schluss", () => {
    let s = runde(frisch(), 9).stand;
    const zwei = runde(s, 8);
    expect(zwei.kosten).toBe(SPIELER_TISCH.kostenGesenkt);
    const drei = runde(zwei.stand, 7);
    expect([drei.antwort, drei.stand.neinGrund, drei.stand.geduld]).toEqual(["nein", "geduld", 0]);
    expect(drei.stand.satz).toBeTruthy();
    s = drei.stand;
    expect(gespraechImFenster(s, "season-2", "herbst")).toMatchObject({ offen: false, grund: "geduld_verbraucht" });
    expect(gespraechImFenster(s, "season-2", "winter")).toMatchObject({ offen: false, grund: "geduld_verbraucht" });
    expect(gespraechImFenster(s, "season-2", "sommer")).toMatchObject({ offen: true, stand: { geduld: SPIELER_TISCH.geduld, hoechstesGebot: 9 } });
    expect(gespraechImFenster(s, "season-3", "herbst")).toMatchObject({ offen: true, stand: { hoechstesGebot: null, verlauf: [] } });
  });

  it("ein Gespräch je Fenster: Neuladen liefert denselben Stand, ein neues Fenster eine neue Geduld", () => {
    const s = runde(frisch(), 8).stand;
    expect(gespraechImFenster(s, "season-2", "herbst").stand).toEqual(s);
    const winter = gespraechImFenster(s, "season-2", "winter").stand;
    expect([winter.geduld, winter.genannt, winter.hoechstesGebot, winter.verlauf.length]).toEqual([SPIELER_TISCH.geduld, {}, 8, 1]);
    const nein = runde(frisch(), 10, { neinSatz: "Nein." }).stand;
    expect(gespraechImFenster(nein, "season-2", "herbst")).toMatchObject({ offen: false, grund: "gespraech_beendet" });
    expect(gespraechImFenster(nein, "season-2", "winter").offen).toBe(true);
  });

  it("volle Forderung ist immer eine Zusage, auch wenn er andere Konditionen will", () => {
    expect(runde(frisch(), 10, { verdikt: "counter_conditions", gegenGehalt: null }).antwort).toBe("zusage");
    expect(runde(frisch(), 10, { verdikt: "counter_money", gegenGehalt: 10 }).antwort).toBe("zusage");
  });

  it("darunter: andere Konditionen sind noch keine Zusage, aber seine genannte Zahl gilt, auch wenn die Forderung steigt", () => {
    const eins = runde(frisch(), 9, { verdikt: "counter_conditions", gegenGehalt: null });
    expect([eins.antwort, eins.verlangt]).toEqual(["gegen", 10]);
    expect(runde(eins.stand, 9, { verdikt: "counter_conditions", gegenGehalt: null }).antwort).toBe("gegen");
    expect(runde(eins.stand, 10, { forderung: 12, verdikt: "counter_conditions", gegenGehalt: null }).antwort).toBe("zusage");
  });

  it("er nennt nie eine Zahl unter seinem Gehaltsboden, und die genannte schliesst ab", () => {
    const eins = runde(frisch(), 8, { gegenGehalt: 9, gehaltsBoden: 9.5 });
    expect([eins.antwort, eins.verlangt]).toEqual(["gegen", 9.5]);
    expect(runde(eins.stand, 9.5, { gegenGehalt: 9, gehaltsBoden: 9.5 }).antwort).toBe("zusage");
  });

  it("ein Boden mit drei Nachkommastellen sperrt die volle Forderung nicht", () => {
    expect(runde(frisch(), 6.63, { forderung: 6.63148, gegenGehalt: 6.63148, gehaltsBoden: 6.63148 }).antwort).toBe("zusage");
  });

  it("unter ein echtes Angebot geht er nicht", () => {
    const interessenten = [{ teamId: "B", name: "B", gehalt: 12 }];
    expect(runde(frisch(), 10, { verdikt: "accept" }, { interessenten })).toMatchObject({ antwort: "gegen", verlangt: 12 });
    expect(runde(frisch(), 12, { verdikt: "accept" }, { interessenten }).antwort).toBe("zusage");
    expect(interessentenFuer({} as GameState, "p1")).toEqual([]);
  });
});

function spiel(teile: string[] = [SPIELER_TISCH_TEIL]) {
  const gs = createGameState({
    teams: [createTeam({ humanControlled: true })],
    players: [createPlayer("p1")],
    rosters: [createRosterEntry("p1", { contractLength: 1 })],
  });
  gs.seasonState.menschenRegel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile };
  let save = { saveId: `tisch-${teile.join("")}`, name: "t", status: "active", gameState: gs } as unknown as PersistedSaveGame;
  const persistence = {
    getSaveById: () => save,
    saveSingleplayerState: (_id: string, gameState: GameState) => (save = { ...save, gameState }),
  } as unknown as PersistenceService;
  return { persistence, stand: () => save, ref: { teamId: "A-A", playerId: "p1" } };
}

describe("Spieler-Tisch am Spielstand", () => {
  it("Teil steht in der Nachrüst-Liste und kommt mit Teil 6b in neue Spiele", () => {
    expect(MENSCHEN_NACHRUESTBAR).toContain(SPIELER_TISCH_TEIL);
    expect(MENSCHEN_TEILE).toContain(SPIELER_TISCH_TEIL);
    const neu = stempleMenschenRegelNeuesSpiel({ season: { id: "season-1" }, seasonState: { seasonId: "season-1" } } as unknown as GameState);
    expect(neu.seasonState.menschenRegel?.teile).toContain(SPIELER_TISCH_TEIL);
  });

  it("was zum Browser geht, enthält keine Schwellen, kein Potenzial und keine Karrierejahre", () => {
    const s = spiel();
    const r = tischAnsicht({ save: s.stand(), ...s.ref });
    if (!r.ok) throw new Error(r.grund);
    expect(JSON.stringify(r.daten)).not.toMatch(/threshold|acceptance|acceptChance|potential|karriere|"vorschau"|"gameState"/i);
  });

  it("Rolle am Tisch: die Stärke, die man sieht, und wer regelmäßig spielt, ist nie nur Ersatz", () => {
    const kader = Array.from({ length: 12 }, (_, i) => createPlayer(`s${i}`, { rating: 90 - i * 5, marketValue: 10 + i * 5 }));
    const gs = createGameState({ players: kader, rosters: kader.map((p) => createRosterEntry(p.id)) });
    gs.seasonState.menschenRegel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: [SPIELER_TISCH_TEIL] };
    // Platz 2 nach Stärke, obwohl sein Marktwert der zweitkleinste ist.
    expect(erwarteteRolleImTeam(gs, "A-A", kader[1]!)).toBe("schluessel");
    expect(erwarteteRolleImTeam(gs, "A-A", kader[9]!)).toBe("ersatz");
    gs.seasonState.matchdayResults = Array.from({ length: 8 }, (_, i) => ({ seasonId: "season-2", matchdayId: `md-${i}`, status: "preview_applied" })) as never;
    gs.playerFormState = [{ playerId: "s9", lastSeasonId: "season-2", verlauf: Array.from({ length: 6 }, () => ({ e: 1 })) }] as never;
    expect(erwarteteRolleImTeam(gs, "A-A", kader[9]!)).toBe("rotation");
  });

  it("ohne den Teil passiert nichts", () => {
    const s = spiel([]);
    expect(spielerTischLesen({ save: s.stand(), ...s.ref, angebot: { laufzeit: 2 } })).toEqual({ ok: false, grund: "regel_aus" });
  });

  it("Öffnen schreibt nichts und zeigt jedes Mal dieselbe Forderung", () => {
    const s = spiel();
    const vorher = s.stand().gameState;
    const lesen = () => {
      const r = spielerTischLesen({ save: s.stand(), ...s.ref, angebot: { laufzeit: 2 } });
      if (!r.ok) throw new Error(r.grund);
      return r.ansicht;
    };
    const eins = lesen();
    expect(lesen().verlangt).toBe(eins.verlangt);
    expect(eins.optionen.map((o) => o.laufzeit)).toEqual([1, 2, 3, 4, 5]);
    expect(s.stand().gameState).toBe(vorher);
  });

  it("zu wenig: gemerkt, danach gilt seine genannte Zahl und wird genau so gebucht", () => {
    const s = spiel();
    const a = spielerTischLesen({ save: s.stand(), ...s.ref, angebot: { laufzeit: 2 } });
    if (!a.ok) throw new Error(a.grund);
    const eins = spielerTischBieten({ save: s.stand(), persistence: s.persistence, ...s.ref, angebot: { laufzeit: 2, gehalt: a.ansicht.verlangt! * 0.5 } });
    if (!eins.ok) throw new Error(`${eins.grund} ${eins.sperren}`);
    expect(eins.unterschrieben).toBe(false);
    expect(eins.stand.geduld).toBeLessThan(SPIELER_TISCH.geduld);
    expect(s.stand().gameState.seasonState.spielerTisch?.["A-A|p1"]).toEqual(eins.stand);
    const zwei = spielerTischBieten({ save: s.stand(), persistence: s.persistence, ...s.ref, angebot: { laufzeit: 2, gehalt: eins.verlangt } });
    if (!zwei.ok) throw new Error(`${zwei.grund} ${zwei.sperren}`);
    expect([zwei.antwort, zwei.unterschrieben]).toEqual(["zusage", true]);
    const eintrag = s.stand().gameState.rosters[0]!;
    expect(eintrag.contractLength).toBe(2);
    expect(s.stand().gameState.seasonState.spielerTisch?.["A-A|p1"]?.phase).toBe("einig");
    expect(eintrag.negotiatedAnnualSalary).toBeCloseTo(eins.verlangt, 2);
    expect(spielerTischBieten({ save: s.stand(), persistence: s.persistence, ...s.ref, angebot: { laufzeit: 3 } })).toMatchObject({ ok: false, grund: "schon_einig" });
  });

  it("Gehälter je Saison am Tisch sind die gebuchten (alle Formen)", () => {
    for (const form of ["front_loaded", "balanced", "back_loaded"] as const) {
      const s = spiel();
      const a = spielerTischLesen({ save: s.stand(), ...s.ref, angebot: { laufzeit: 3, form } });
      if (!a.ok) throw new Error(a.grund);
      const gebot = Math.round((a.ansicht.verlangt! + 0.37) * 100) / 100;
      const r = spielerTischBieten({ save: s.stand(), persistence: s.persistence, ...s.ref, angebot: { laufzeit: 3, form, gehalt: gebot } });
      if (!r.ok) throw new Error(`${r.grund} ${r.sperren}`);
      expect(s.stand().gameState.rosters[0]!.yearlySalarySchedule!.map((z) => z.salary)).toEqual(verteileJahresgehalt(gebot, 3, form));
    }
  });

  it("die genannte Zahl geht durch Vorschau und Unterschrift", () => {
    const s = spiel();
    const basis = { save: s.stand(), ...s.ref, action: "renew" as const, contractLength: 2 };
    const forderung = previewContractRenewalAction(basis).negotiationPreview!.expectedSalary!;
    const gebot = Math.round(forderung * 80) / 100;
    expect(previewContractRenewalAction({ ...basis, offeredSalary: gebot }).negotiationPreview!.verdict).not.toBe("accept");
    const mit = previewContractRenewalAction({ ...basis, offeredSalary: gebot, genannteForderungGehalt: gebot });
    expect(mit.negotiationPreview!.verdict).toBe("accept");
  });

  it("mehr Geld dreht ein Nein nie: ab voller Forderung zaehlt das echte Gebot", () => {
    const s = spiel();
    const echt = renewal.previewContractRenewalAction;
    const spion = vi.spyOn(renewal, "previewContractRenewalAction").mockImplementation((e) => {
      const v = echt(e);
      return e.offeredSalary == null ? { ...v, blockingReasons: [...v.blockingReasons, "morale_refuses_extension"] } : v;
    });
    try {
      const forderung = echt({ save: s.stand(), ...s.ref, action: "renew", contractLength: 2 }).negotiationPreview!.expectedSalary!;
      const r = spielerTischBieten({ save: s.stand(), persistence: s.persistence, ...s.ref, angebot: { laufzeit: 2, gehalt: Math.round(forderung * 130) / 100 } });
      expect(r).toMatchObject({ ok: true, antwort: "zusage" });
    } finally {
      spion.mockRestore();
    }
  });

  it("die KI in einem Zug bekommt dasselbe wie der Mensch, der seine Forderung bietet", () => {
    const mensch = spiel();
    const ki = spiel();
    const a = spielerTischLesen({ save: mensch.stand(), ...mensch.ref, angebot: { laufzeit: 2 } });
    if (!a.ok) throw new Error(a.grund);
    const m = spielerTischBieten({ save: mensch.stand(), persistence: mensch.persistence, ...mensch.ref, angebot: { laufzeit: 2, gehalt: a.ansicht.verlangt } });
    const k = spielerTischEinZug({ save: ki.stand(), persistence: ki.persistence, ...ki.ref, laufzeit: 2 });
    if (!m.ok || !k.ok) throw new Error("kein Ergebnis");
    expect([k.antwort, k.verlangt, k.stand]).toEqual([m.antwort, m.verlangt, m.stand]);
  });
});
