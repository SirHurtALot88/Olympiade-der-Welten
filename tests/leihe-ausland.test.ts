import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { beendeLeihenZumSaisonende, fuehreLeiheAus, pruefeLeihe, zieheKaufOption, type LeiheBedingungen } from "@/lib/leihe/leihe";
import { auslandLeiheGehalt, holeAlleAusDemAusland, insAuslandVerliehen, leiheSicht } from "@/lib/leihe/leihe-ausland";
import { vorgemerkteAuslandSpieler } from "@/lib/market/ausland-direktkauf";
import { frischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";

const ENVS = ["OLY_LEIHE", "OLY_AUSLAND_LEIHE"];
const gemerkt = new Map<string, string | undefined>();
const marke = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const KLUB = "AUR-2-01";

/** Unser Klub "B" (Liga 2, 13 Spieler) und ein Auslandsklub der 2. Liga (13 Spieler). */
function spielstand(extra: Record<string, unknown> = {}): GameState {
  const spieler = (team: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${team}-${i}`, name: `${team} ${i}`, marketValue: 30 - i }));
  const b = spieler("B", 13);
  const x = spieler("X", 13);
  return {
    season: { id: "season-1", name: "Saison 1", currentMatchday: 1, matchdayIds: ["m1", "m2", "m3", "m4"] },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "m1", status: "open" },
    scenarioMeta: { gameMode: "battle" },
    players: [...b, ...x],
    rosters: b.map((p) => ({ id: `r-${p.id}`, teamId: "B", playerId: p.id, salary: 2, negotiatedAnnualSalary: 2, contractLength: 3, upkeep: 0 })),
    teams: [{ teamId: "B", name: "B-Klub", cash: 50, humanControlled: true }],
    teamIdentities: [],
    transferHistory: [],
    schattenWelt: { version: 1, angelegtNach: 0, letzterAbschluss: 0, verlauf: [], teams: [{ id: KLUB, k: "AUR", liga: 2, kasse: 100, spieler: x.map((p) => ({ p: p.id, g: 2, e: 3 })) }] },
    seasonState: { seasonId: "season-1", matchdayResults: [], playerDisciplinePerformances: [], leihe: marke, auslandLeihe: marke, finanzenJeSpieltag: { version: "v1", seasonId: "season-1" }, leagueByTeamId: { B: "liga2" }, ...extra },
  } as unknown as GameState;
}

const rein: LeiheBedingungen = { verleiherTeamId: KLUB, ausleiherTeamId: "B", playerId: "X-12", dauer: "saisonende", gehaltsAnteil: 0.6, einsatzVersprechen: false, kaufOption: 25, rueckruf: false };
const raus: LeiheBedingungen = { ...rein, verleiherTeamId: "B", ausleiherTeamId: KLUB, playerId: "B-12", kaufOption: null };
const klub = (gs: GameState) => gs.schattenWelt!.teams[0]!;
const alle = (gs: GameState) => [...gs.rosters.map((r) => r.playerId), ...klub(gs).spieler.map((v) => v.p)];
const einmal = (gs: GameState) => expect(new Set(alle(gs)).size).toBe(alle(gs).length);

describe("Leihe mit dem Ausland", () => {
  beforeEach(() => ENVS.forEach((e) => {
    gemerkt.set(e, process.env[e]);
    delete process.env[e];
  }));
  afterEach(() => ENVS.forEach((e) => {
    if (gemerkt.get(e) === undefined) delete process.env[e];
    else process.env[e] = gemerkt.get(e);
  }));

  it("rechnet dem Auslandsklub seinen Gehaltsteil", () => {
    expect(auslandLeiheGehalt(1, 2, 0.6, true)).toEqual({ klubKasse: -0.8, vonUns: 0 });
    expect(auslandLeiheGehalt(0.5, 2, 0.6, true)).toEqual({ klubKasse: -1.4, vonUns: 0 });
    expect(auslandLeiheGehalt(1, 2, 0.6, false)).toEqual({ klubKasse: -2, vonUns: 0.8 });
  });

  it("holt einen Spieler herein und bringt ihn am Saisonende zurück", () => {
    const gs = spielstand();
    const sicht = leiheSicht(gs, KLUB);
    expect(pruefeLeihe(sicht, rein)).toBeNull();
    const neu = fuehreLeiheAus(gs, rein);
    einmal(neu);
    expect(neu.rosters.find((r) => r.playerId === "X-12")).toMatchObject({ teamId: "B", leihe: { verleiherTeamId: KLUB, gehaltsAnteil: 0.6 } });
    expect(frischVerlaengertGrund(neu, "X-12")).toBe("frisch_verlaengert:leihe");
    const gebuehr = neu.rosters.find((r) => r.playerId === "X-12")!.leihe!.gebuehr;
    expect(klub(neu).kasse).toBeCloseTo(100 + gebuehr - 0.8);
    expect(neu.teams[0]!.cash).toBeCloseTo(50 - gebuehr);
    const ende = beendeLeihenZumSaisonende(neu);
    einmal(ende);
    expect(ende.rosters.some((r) => r.playerId === "X-12")).toBe(false);
    expect(klub(ende).spieler.find((v) => v.p === "X-12")).toEqual({ p: "X-12", g: 2, e: 3 });
  });

  it("gibt einen eigenen hinaus, schützt ihn dort und holt ihn zurück", () => {
    const gs = spielstand();
    const neu = fuehreLeiheAus(gs, raus);
    einmal(neu);
    expect(neu.rosters.some((r) => r.playerId === "B-12")).toBe(false);
    expect(insAuslandVerliehen(neu).map((r) => r.playerId)).toEqual(["B-12"]);
    expect(vorgemerkteAuslandSpieler(neu).has("B-12")).toBe(true);
    for (const ende of [beendeLeihenZumSaisonende(neu), holeAlleAusDemAusland(neu)]) {
      einmal(ende);
      const zurueck = ende.rosters.find((r) => r.playerId === "B-12")!;
      expect(zurueck).toMatchObject({ teamId: "B", salary: 2 });
      expect(zurueck.leihe).toBeUndefined();
      expect(klub(ende).spieler.some((v) => v.p === "B-12")).toBe(false);
    }
  });

  it("Kaufoption: er bleibt, das Geld geht an den Auslandsklub", () => {
    const neu = fuehreLeiheAus(spielstand(), rein);
    const gezogen = zieheKaufOption({ ...neu, gamePhase: "season_completed" }, "B", "X-12");
    expect(gezogen).toMatchObject({ ok: true });
    if (!gezogen.ok) return;
    const ende = beendeLeihenZumSaisonende(gezogen.gameState);
    einmal(ende);
    expect(ende.rosters.find((r) => r.playerId === "X-12")).toMatchObject({ teamId: "B", purchasePrice: 25 });
    expect(klub(ende).kasse).toBeCloseTo(klub(neu).kasse + 25);
    expect(ende.teams[0]!.cash).toBeCloseTo(neu.teams[0]!.cash - 25);
  });

  it("ohne Stempel oder bis zum Winter gibt es das nicht", () => {
    const alt = spielstand({ auslandLeihe: undefined });
    expect(pruefeLeihe(leiheSicht(alt, KLUB), rein)).toMatch(/keine Leihen mit dem Ausland/);
    expect(pruefeLeihe(leiheSicht(spielstand(), KLUB), { ...rein, dauer: "winter", kaufOption: null })).toMatch(/bis Saisonende/);
  });
});
