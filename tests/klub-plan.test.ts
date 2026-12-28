/**
 * KLUB-PLAN (27.12., Paket K2, `docs/regeln/klub-plan.md`): jeder KI-Klub führt einen Plan mit Ziel, Töpfen, Schwächen, Kader und Wünschen.
 * Geprüft wird die Wirkung: die Töpfe gehen genau auf, jeder zahlungsfähige Klub will jemanden, der Plan verrät keine Werte, erreicht keinen Menschen,
 * wird nur aus Anlass neu gerechnet, und ohne die Regel passiert nichts.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { kaufWartetAufPreseason, planWunschFolge } from "@/lib/ai/kaeufer-gebot";
import { mitKlubPlan } from "@/lib/ai/ki-fehlkauf";
import { berechneKiMerklisteFuerTeam } from "@/lib/ai/ki-merkliste";
import { klubPlanReserveFuer } from "@/lib/ai/klub-plan-reserve";
import { aktualisiereKlubPlaene, berechneKlubPlan, klubPlanAnlaesse, klubPlanToepfeFuer, klubPlanVon } from "@/lib/ai/klub-plan";
import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { nebelKasseFuerBrowser, uebernehmeServerKassen } from "@/lib/finance/nebel-kasse-filter";
import { TEAM_GENERAL_MANAGER_PROFILES } from "@/lib/foundation/team-general-managers";
import { stempleKiFensterPlanNeuesSpiel } from "@/lib/resolve/ki-fenster-plan";
import { klubPlanRegelFuer, stempleKlubPlanRegel, stempleKlubPlanRegelNeuesSpiel } from "@/lib/resolve/klub-plan";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { stempleTransferMitte } from "@/lib/resolve/transfer-mitte";
import { stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";

const DISZIPLINEN = ["d-1", "d-2", "d-3", "d-4"];
const ENV = ["OLY_KLUB_PLAN", "NEXT_PUBLIC_OLY_KLUB_PLAN"] as const;
const gemerkt: Record<string, string | undefined> = {};

function makeTeam(teamId: string, cash: number, humanControlled = false): Team {
  return { teamId, shortCode: teamId, name: teamId, budget: 325, cash, identityId: teamId, humanControlled, rosterLimit: 14, logoPath: null } as Team;
}

function makePlayer(id: string, werte: number[], marktwert: number): Player {
  return {
    id,
    name: `Spieler ${id}`,
    rating: 50,
    marketValue: marktwert,
    salaryDemand: 2,
    className: "Hero",
    race: "Human",
    alignment: "neutral",
    gender: "n/a",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 50, spe: 50, men: 50, soc: 50 },
    preferredDisciplineIds: [],
    disciplineRatings: Object.fromEntries(DISZIPLINEN.map((d, i) => [d, werte[i % werte.length]!])),
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    fatigue: 0,
    form: 0,
    potential: 0,
    trainingMode: "mittel",
    currentXP: 0,
    injuryStatus: "healthy",
  } as unknown as Player;
}

const KI = ["K-REICH", "K-ARM", "K-MITTE"];
const ALLE = ["M-M", "B-B", ...KI];
const KASSE: Record<string, number> = { "M-M": 200, "B-B": 200, "K-REICH": 400, "K-ARM": 2, "K-MITTE": 60 };
const STAERKE: Record<string, number> = { "M-M": 80, "B-B": 70, "K-REICH": 55, "K-ARM": 35, "K-MITTE": 45 };

/** Zwei Menschen und drei KI-Klubs (reich, arm, mittel) mit je 12 Spielern, dazu freie Spieler. */
function spielstand(extra?: (s: GameState) => void): GameState {
  const players: Player[] = [];
  const rosters: Array<Record<string, unknown>> = [];
  for (const team of ALLE) {
    for (let i = 0; i < 12; i += 1) {
      const id = `${team}-${i}`;
      players.push(makePlayer(id, [STAERKE[team]! + ((i * 7) % 11), STAERKE[team]! - ((i * 3) % 9), STAERKE[team]! + ((i * 5) % 13), STAERKE[team]!], 4 + i));
      rosters.push({ id: `r-${id}`, teamId: team, playerId: id, contractLength: i % 3 === 0 ? 1 : 3, salary: team === "K-ARM" ? 3 : 2 });
    }
  }
  for (let i = 0; i < 30; i += 1) players.push(makePlayer(`f${i}`, [40 + ((i * 3) % 55), 40 + ((i * 7) % 55), 40 + ((i * 11) % 55), 40], 3 + (i % 20)));
  const ids = Array.from({ length: 10 }, (_, i) => `season-1-matchday-${i + 1}`);
  const state = {
    gamePhase: "season_active",
    season: { id: "season-1", name: "Season 1", year: 2028, currentMatchday: 3, matchdayIds: ids },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: {},
      matchdayResults: [
        { seasonId: "season-1", matchdayId: ids[0] },
        { seasonId: "season-1", matchdayId: ids[1] },
      ],
      teamControlSettings: Object.fromEntries(
        ALLE.map((teamId) => [teamId, { teamId, controlMode: KI.includes(teamId) ? "ai" : "manual", ownerId: KI.includes(teamId) ? "ai" : teamId === "M-M" ? "user_local" : "franky_remote_placeholder", ownerSlot: "user" }]),
      ),
    },
    matchdayState: { matchdayId: ids[2], status: "open", resolvedFixtureIds: ids.slice(0, 2) },
    teams: ALLE.map((teamId) => makeTeam(teamId, KASSE[teamId]!, !KI.includes(teamId))),
    players,
    rosters,
    disciplines: DISZIPLINEN.map((id, i) => ({ id, name: id, category: i % 2 ? "speed" : "power", weight: 1 })),
    transferHistory: [],
    teamIdentities: [],
  } as unknown as GameState;
  extra?.(state);
  return state;
}

const mitRegel = (extra?: (s: GameState) => void) => stempleKlubPlanRegelNeuesSpiel(spielstand(extra));

describe("Klub-Plan", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Stempel: nur neue Spiele, Rückweg alt bleibt alt", () => {
    expect(klubPlanRegelFuer(spielstand())).toBe("alt");
    expect(klubPlanRegelFuer(stempleKlubPlanRegel(spielstand()))).toBe("alt");
    expect(klubPlanRegelFuer(mitRegel())).toBe("neu");
    process.env.OLY_KLUB_PLAN = "alt";
    const alt = mitRegel();
    delete process.env.OLY_KLUB_PLAN;
    expect(klubPlanRegelFuer(stempleKlubPlanRegel(alt))).toBe("alt");
    process.env.OLY_KLUB_PLAN = "alt-sofort";
    expect(aktualisiereKlubPlaene(mitRegel()).seasonState.klubPlan).toBeUndefined();
  });

  it("ohne Regel ändert sich nichts", () => {
    const state = spielstand();
    expect(aktualisiereKlubPlaene(state)).toBe(state);
    expect(klubPlanVon(state, "K-REICH")).toBeNull();
  });

  it("nur KI-Klubs bekommen einen Plan, Menschen nie", () => {
    const state = aktualisiereKlubPlaene(mitRegel());
    expect(Object.keys(state.seasonState.klubPlan ?? {}).sort()).toEqual([...KI].sort());
    expect(klubPlanVon(state, "M-M")).toBeNull();
  });

  it("die Töpfe ergeben zusammen genau Kasse plus sichere Einnahmen", () => {
    const state = aktualisiereKlubPlaene(mitRegel());
    for (const teamId of KI) {
      const t = klubPlanToepfeFuer(state, teamId, state.seasonState.klubPlan![teamId]!.anteile);
      const summe = t.gehalt + t.kredit + t.reserve + t.verlaengern + t.kaufen + t.bauen + t.gesperrt;
      expect(Math.round(summe * 100)).toBe(Math.round(Math.max(0, t.gesamt) * 100));
      expect(Math.round(t.gesamt * 100)).toBe(Math.round((t.kasse + t.sichereEinnahmen) * 100));
    }
  });

  it("die Rücklage ist nur ein Puffer (ohne Gebäude höchstens ein Fünftel eines Jahresgehalts), der Rest ist frei", () => {
    const state = aktualisiereKlubPlaene(mitRegel());
    const jahresGehalt = state.rosters.filter((r) => r.teamId === "K-REICH").reduce((s, r) => s + (r.salary ?? 0), 0);
    const t = klubPlanToepfeFuer(state, "K-REICH", state.seasonState.klubPlan!["K-REICH"]!.anteile);
    expect(t.reserve).toBeGreaterThan(0);
    expect(t.reserve).toBeLessThanOrEqual(jahresGehalt * 0.2 + 0.01);
  });

  it("jeder zahlungsfähige Klub hat höchstens 8 Wünsche, mindestens einen, nie eigene Spieler und höchstens 3 Schwächen", () => {
    const state = aktualisiereKlubPlaene(mitRegel());
    for (const teamId of KI) {
      const plan = state.seasonState.klubPlan![teamId]!;
      const toepfe = klubPlanToepfeFuer(state, teamId, plan.anteile);
      expect(plan.schwaechen.length).toBeLessThanOrEqual(3);
      expect(plan.wuensche.length).toBeLessThanOrEqual(8);
      if (toepfe.fehlbetrag <= 0) expect(plan.wuensche.length).toBeGreaterThan(0);
      const eigene = new Set(state.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
      for (const w of plan.wuensche) {
        expect(eigene.has(w.playerId)).toBe(false);
        expect(w.besitzerTeamId).not.toBe(teamId);
        if (w.weg === "vertragsende") expect(w.hoechstpreis).toBe(0);
      }
      for (const zeile of plan.kader) expect(eigene.has(zeile.playerId)).toBe(true);
    }
  });

  it("Käufer-Gebote: nur jetzt bezahlbare Wünsche führen die Liste an, wiederholbar, ohne Regel keine", () => {
    const state = aktualisiereKlubPlaene(mitRegel());
    const kaufbar = state.seasonState.klubPlan!["K-REICH"]!.wuensche.filter((w) => w.weg === "kasse" || w.weg === "raten" || w.weg === "erst_verkaufen").map((w) => w.playerId);
    const folge = planWunschFolge(state, "K-REICH", "save-a");
    expect(folge.size).toBeGreaterThan(0);
    for (const playerId of folge.keys()) expect(kaufbar).toContain(playerId);
    expect(planWunschFolge(state, "K-REICH", "save-a")).toEqual(folge);
    expect(planWunschFolge(spielstand(), "K-REICH", "save-a").size).toBe(0);
  });

  it("Preseason-Käufer: erst nach dem Fenster zur Saisonmitte wartet rund die Hälfte, ohne Regel niemand", () => {
    const basis = stempleTransferWechsel(stempleSaisonKalenderNeuesSpiel(mitRegel()));
    const amSpieltag = (nr: number) => ({ ...basis, season: { ...basis.season, currentMatchday: nr }, matchdayState: { ...basis.matchdayState, matchdayId: basis.season.matchdayIds![nr - 1]! } }) as GameState;
    const anteil = (state: GameState) => Array.from({ length: 200 }, (_, i) => (kaufWartetAufPreseason(state, "K-REICH", `save-${i}`) ? 1 : 0)).reduce<number>((a, b) => a + b, 0) / 200;
    expect(anteil(amSpieltag(3))).toBe(0);
    expect(anteil(amSpieltag(8))).toBeGreaterThan(0.35);
    expect(anteil(amSpieltag(8))).toBeLessThan(0.65);
    expect(anteil({ ...amSpieltag(8), seasonState: { ...amSpieltag(8).seasonState, klubPlanRegel: null } } as GameState)).toBe(0);
  });

  it("Wintermarkt: eine reiche KI bekommt mit der Regel mehr frei, aber nie mehr als die Kasse über der Plan-Reserve", () => {
    const winter = stempleTransferMitte(
      mitRegel((s) => {
        s.season = { ...s.season, id: "season-2", currentMatchday: 6, matchdayIds: Array.from({ length: 10 }, (_, i) => `season-2-matchday-${i + 1}`) };
        s.seasonState = { ...s.seasonState, seasonId: "season-2", matchdayResults: s.season.matchdayIds!.slice(0, 5).map((matchdayId) => ({ seasonId: "season-2", matchdayId })) as never };
        s.matchdayState = { matchdayId: s.season.matchdayIds![5]!, status: "open", resolvedFixtureIds: [] } as never;
        // Kleine Gehälter und voller Kader: kein Kaderpflicht-Zuschlag, kaum Abfluss bis Saisonende.
        for (const r of s.rosters) if (r.teamId === "K-REICH") r.salary = 0.1;
        for (let i = 0; i < 4; i += 1) {
          s.players.push(makePlayer(`x${i}`, [50, 50, 50, 50], 4));
          s.rosters.push({ id: `r-x${i}`, teamId: "K-REICH", playerId: `x${i}`, contractLength: 3, salary: 0.1 } as never);
        }
      }),
    );
    const frei = (state: GameState) => berechneVorstandBudgetStand(state, "K-REICH").investition.frei;
    const ohne = { ...winter, seasonState: { ...winter.seasonState, klubPlanRegel: null } } as GameState;
    expect(frei(winter)).toBeGreaterThan(frei(ohne));
    expect(frei(winter)).toBeLessThanOrEqual(400 - klubPlanReserveFuer(winter, "K-REICH"));
  });

  it("Wintermarkt: wer die Restgehälter nicht decken kann, kauft nicht für mehr ein, als er einnimmt", () => {
    const winter = stempleTransferMitte(
      mitRegel((s) => {
        s.season = { ...s.season, id: "season-2", currentMatchday: 6, matchdayIds: Array.from({ length: 10 }, (_, i) => `season-2-matchday-${i + 1}`) };
        s.seasonState = { ...s.seasonState, seasonId: "season-2", matchdayResults: s.season.matchdayIds!.slice(0, 5).map((matchdayId) => ({ seasonId: "season-2", matchdayId })) as never };
        s.matchdayState = { matchdayId: s.season.matchdayIds![5]!, status: "open", resolvedFixtureIds: [] } as never;
        // Kasse 400, aber Gehälter weit darüber: bis Saisonende fehlt Geld.
        for (const r of s.rosters) if (r.teamId === "K-REICH") r.salary = 40;
      }),
    );
    const frei = (state: GameState) => berechneVorstandBudgetStand(state, "K-REICH").investition.frei;
    // Ohne die Regel gäbe der normale Topf Geld frei.
    expect(frei({ ...winter, seasonState: { ...winter.seasonState, klubPlanRegel: null } } as GameState)).toBeGreaterThan(0);
    expect(frei(winter)).toBe(0);
    const mitVerkauf = {
      ...winter,
      transferHistory: [{ id: "v1", seasonId: "season-2", matchdayId: "season-2-matchday-6", transferType: "sell", fromTeamId: "K-REICH", playerId: "weg", fee: 30, netCashImpact: 30 }],
    } as unknown as GameState;
    expect(frei(mitVerkauf)).toBeGreaterThan(0);
    expect(frei(mitVerkauf)).toBeLessThanOrEqual(30);
  });

  it("Preseason ab Saison 2: ein KI-Klub bekommt die Kasse über der Plan-Reserve als Ablöse-Topf, ohne Regel nicht", () => {
    const preseason = stempleSaisonKalenderNeuesSpiel(
      mitRegel((s) => {
        s.season = { ...s.season, id: "season-2", currentMatchday: 1, matchdayIds: Array.from({ length: 10 }, (_, i) => `season-2-matchday-${i + 1}`) };
        s.seasonState = { ...s.seasonState, seasonId: "season-2", matchdayResults: [] };
        s.matchdayState = { matchdayId: "season-2-matchday-1", status: "open", resolvedFixtureIds: [] } as never;
        // Wenig Vertrauen und ein Kauf dieser Saison: der normale Topf ist knapp, die Kasse trotzdem voll.
        s.seasonState.boardConfidence = { "K-REICH": { teamId: "K-REICH", value: 1, pressure: 5, warnings: [] } } as never;
        s.transferHistory = [{ id: "t-1", seasonId: "season-2", transferType: "buy", toTeamId: "K-REICH", playerId: "K-REICH-0", fee: 400 }] as never;
      }),
    );
    const frei = (state: GameState) => berechneVorstandBudgetStand(state, "K-REICH").investition.frei;
    const ohne = { ...preseason, seasonState: { ...preseason.seasonState, klubPlanRegel: null } } as GameState;
    expect(frei(ohne)).toBeLessThan(200);
    expect(frei(preseason)).toBeGreaterThan(300);
    expect(frei(preseason)).toBeLessThanOrEqual(400);

    // Mit den Marktrunden bleibt der Sicherheitsboden liegen (mit winzigen Gehältern, damit er über der Plan-Reserve liegt).
    const mitRunden = stempleKiFensterPlanNeuesSpiel({ ...preseason, rosters: preseason.rosters.map((r) => (r.teamId === "K-REICH" ? { ...r, salary: 0.1 } : r)) });
    const boden = berechneVorstandBudgetStand(mitRunden, "K-REICH").bau.sicherheitsboden;
    expect(boden).toBeGreaterThan(klubPlanReserveFuer(mitRunden, "K-REICH"));
    expect(frei(mitRunden)).toBeCloseTo(400 - boden, 1);
    // Knapp über dem Boden bleibt nur der normale Vorstandstopf, wie ohne die Preseason-Zusatzfreigabe.
    const amBoden = { ...mitRunden, teams: mitRunden.teams.map((t) => (t.teamId === "K-REICH" ? { ...t, cash: boden + 1 } : t)) };
    const ohnePlan = { ...amBoden, seasonState: { ...amBoden.seasonState, klubPlanRegel: null } } as GameState;
    expect(frei(amBoden)).toBeCloseTo(Math.max(1, frei(ohnePlan)), 1);
  });

  it("Preseason mit Marktrunden: unter dem Pflichtkader gibt es trotz Sicherheitsboden Geld für Notkäufe", () => {
    const knapp = stempleKiFensterPlanNeuesSpiel(
      stempleSaisonKalenderNeuesSpiel(
        mitRegel((s) => {
          s.season = { ...s.season, id: "season-2", currentMatchday: 1, matchdayIds: Array.from({ length: 10 }, (_, i) => `season-2-matchday-${i + 1}`) };
          s.seasonState = { ...s.seasonState, seasonId: "season-2", matchdayResults: [] };
          s.matchdayState = { matchdayId: "season-2-matchday-1", status: "open", resolvedFixtureIds: [] } as never;
          s.teams = s.teams.map((t) => (t.teamId === "K-REICH" ? { ...t, cash: 5 } : t));
          for (const r of s.rosters) if (r.teamId === "K-REICH") r.salary = 40;
          s.rosters = s.rosters.filter((r) => r.teamId !== "K-REICH").concat(s.rosters.filter((r) => r.teamId === "K-REICH").slice(0, 3));
        }),
      ),
    );
    const stand = berechneVorstandBudgetStand(knapp, "K-REICH");
    expect(stand.bau.sicherheitsboden).toBeGreaterThan(5);
    expect(stand.investition.frei).toBeGreaterThan(0);
  });

  const mitManager = (archetype: string, extra?: (s: GameState) => void) =>
    mitRegel((s) => {
      const gmId = TEAM_GENERAL_MANAGER_PROFILES.find((p) => p.archetype === archetype)!.gmId;
      s.seasonState.teamGeneralManagers = { "K-REICH": { teamId: "K-REICH", gmId } as never };
      extra?.(s);
    });
  const sterneVon = (state: GameState) => berechneKlubPlan(state, "K-REICH").wuensche.filter((w) => w.star);

  it("Stern-Plätze: ohne Manager höchstens einer, Star-Jäger zwei bis drei ganz oben, der Sparer keiner", () => {
    expect(sterneVon(mitRegel())).toHaveLength(1);
    const jaeger = berechneKlubPlan(mitManager("star_chaser"), "K-REICH").wuensche;
    const sterne = jaeger.filter((w) => w.star);
    expect(sterne.length).toBeGreaterThanOrEqual(2);
    expect(sterne.length).toBeLessThanOrEqual(3);
    expect(jaeger.slice(0, sterne.length)).toEqual(sterne);
    for (const w of sterne) {
      expect(w.disciplineId).toBeNull();
      expect(["kasse", "raten", "erst_verkaufen"]).toContain(w.weg);
    }
    expect(sterneVon(mitManager("bargain_hunter"))).toHaveLength(0);
  });

  it("Stern-Plätze: nur bezahlbar, und wer auf dem Gebiet schon genug Stars hat, sucht dort keinen", () => {
    const ohneGeld = mitManager("star_chaser", (s) => {
      s.teams = s.teams.map((t) => (t.teamId === "K-REICH" ? { ...t, cash: -500 } : t));
    });
    expect(sterneVon(ohneGeld)).toHaveLength(0);
    const satt = mitManager("star_chaser", (s) => {
      for (const p of s.players) if (p.id === "K-REICH-0" || p.id === "K-REICH-1") p.disciplineRatings = Object.fromEntries(DISZIPLINEN.map((d) => [d, 99]));
    });
    expect(sterneVon(satt)).toHaveLength(0);
  });

  it("der Plan verrät keine Werte fremder Spieler", () => {
    const state = aktualisiereKlubPlaene(mitRegel());
    for (const plan of Object.values(state.seasonState.klubPlan ?? {})) {
      for (const w of plan.wuensche) expect(Object.keys(w).filter((k) => k !== "star").sort()).toEqual(["besitzerTeamId", "disciplineId", "hoechstpreis", "playerId", "seit", "weg"]);
      for (const zeile of plan.kader) expect(Object.keys(zeile).every((k) => ["playerId", "urteil", "grund", "mindestpreis"].includes(k))).toBe(true);
      expect(JSON.stringify(plan).length).toBeLessThan(3500);
    }
  });

  it("ist deterministisch und wird ohne Anlass nicht neu gerechnet", () => {
    const einmal = aktualisiereKlubPlaene(mitRegel());
    expect(einmal.seasonState.klubPlan).toEqual(aktualisiereKlubPlaene(mitRegel()).seasonState.klubPlan);
    expect(aktualisiereKlubPlaene(einmal)).toBe(einmal);
    expect(klubPlanAnlaesse(einmal, "K-REICH", einmal.seasonState.klubPlan!["K-REICH"])).toEqual([]);
  });

  it("rechnet aus Anlass neu: verkaufter Spieler, weggekaufter Wunsch, Spieltag 5, neue Saison", () => {
    const eins = aktualisiereKlubPlaene(mitRegel());
    const plan = eins.seasonState.klubPlan!["K-REICH"]!;
    const gehalten = plan.kader.find((z) => z.urteil !== "abgeben")!;
    const ohne: GameState = { ...eins, rosters: eins.rosters.filter((r) => r.playerId !== gehalten.playerId) };
    expect(klubPlanAnlaesse(ohne, "K-REICH", plan)).toContain("verkauft");
    const wunsch = plan.wuensche[0]!;
    const weg: GameState = {
      ...eins,
      rosters: [...eins.rosters.filter((r) => r.playerId !== wunsch.playerId), { id: "r-neu", teamId: wunsch.besitzerTeamId === "M-M" ? "B-B" : "M-M", playerId: wunsch.playerId, contractLength: 3, salary: 2 } as never],
    };
    expect(klubPlanAnlaesse(weg, "K-REICH", plan)).toContain("wunsch_weg");
    const spaeter: GameState = {
      ...eins,
      seasonState: { ...eins.seasonState, matchdayResults: eins.season.matchdayIds.slice(0, 5).map((matchdayId) => ({ seasonId: "season-1", matchdayId })) as never },
    };
    expect(klubPlanAnlaesse(spaeter, "K-REICH", plan)).toContain("spieltag5");
    const neueSaison: GameState = { ...eins, season: { ...eins.season, id: "season-2" }, seasonState: { ...eins.seasonState, seasonId: "season-2" } };
    expect(klubPlanAnlaesse(neueSaison, "K-REICH", plan)).toContain("neue_saison");
    expect(klubPlanVon(neueSaison, "K-REICH")).toBeNull();
  });

  it("rechnet neu, wenn ein neuer Manager kommt und wenn die Geldnot vorbei ist", () => {
    const eins = aktualisiereKlubPlaene(mitRegel());
    const plan = eins.seasonState.klubPlan!["K-REICH"]!;
    expect(klubPlanAnlaesse(eins, "K-REICH", { ...plan, merker: { ...plan.merker, manager: "ein-anderer" } })).toContain("neuer_manager");
    const ausNot = { ...plan, kader: [{ ...plan.kader[0]!, urteil: "abgeben" as const, grund: "geld" as const }, ...plan.kader.slice(1)] };
    expect(klubPlanAnlaesse(eins, "K-REICH", ausNot)).toContain("kasse_erholt");
  });

  it("fehlt Geld für die Gehälter, kommt etwas auf den Verkaufszettel", () => {
    const pleite = mitRegel((s) => {
      s.teams = s.teams.map((t) => (t.teamId === "K-ARM" ? { ...t, cash: -500 } : t));
      // Über dem Mindestkader von 12, sonst darf niemand gehen.
      for (const id of ["K-ARM-12", "K-ARM-13"]) {
        s.players.push(makePlayer(id, [30, 30, 30, 30], 3));
        s.rosters.push({ id: `r-${id}`, teamId: "K-ARM", playerId: id, contractLength: 3, salary: 3 } as never);
      }
    });
    const plan = berechneKlubPlan(pleite, "K-ARM");
    expect(klubPlanToepfeFuer(pleite, "K-ARM", plan.anteile).fehlbetrag).toBeGreaterThan(0);
    expect(plan.kader.some((z) => z.urteil === "abgeben" && z.mindestpreis != null)).toBe(true);
    // Der Erlös stopft das Loch, er wird nicht gleich wieder ausgegeben.
    expect(plan.wuensche.filter((w) => w.weg === "erst_verkaufen" || w.star)).toEqual([]);
  });

  it("der Browser bekommt den Plan nie, und beim Speichern bleibt der Plan des Servers", () => {
    const server = aktualisiereKlubPlaene(mitRegel());
    const browser = nebelKasseFuerBrowser(server, "user_local");
    expect(browser.seasonState.klubPlan).toBeUndefined();
    const zurueck = uebernehmeServerKassen(browser, server, "user_local");
    expect(zurueck.seasonState.klubPlan).toEqual(server.seasonState.klubPlan);
  });

  it("Leser Merkliste: sie zeigt die Wünsche des Plans, auch die heute zu teuren", () => {
    const state = aktualisiereKlubPlaene(mitRegel());
    const arm: GameState = { ...state, teams: state.teams.map((t) => (t.teamId === "K-REICH" ? { ...t, cash: 0 } : t)) };
    const wuensche = arm.seasonState.klubPlan!["K-REICH"]!.wuensche;
    const liste = berechneKiMerklisteFuerTeam(arm, "K-REICH");
    expect(liste.map((e) => e.playerId)).toEqual(wuensche.map((w) => w.playerId));
    expect(liste[0]!.stufe).toBe(3);
  });

  it("Leser Fehlkauf: wen der Plan hält, der ist keiner; wen er aus Geldnot abgibt, steht vorn", () => {
    const state = aktualisiereKlubPlaene(mitRegel());
    const plan = state.seasonState.klubPlan!["K-REICH"]!;
    const gehalten = plan.kader.find((z) => z.urteil !== "abgeben")!.playerId;
    const offen = "K-REICH-99";
    const geld = state.rosters.find((r) => r.teamId === "K-REICH" && r.playerId !== gehalten)!.playerId;
    const mitGeldnot: GameState = {
      ...state,
      seasonState: { ...state.seasonState, klubPlan: { ...state.seasonState.klubPlan, "K-REICH": { ...plan, kader: [...plan.kader.filter((z) => z.playerId !== geld), { playerId: geld, urteil: "abgeben", grund: "geld", mindestpreis: 1 }] } } },
    };
    const kandidaten = [gehalten, offen].map((playerId) => ({ teamId: "K-REICH", playerId, activePlayerId: `r-${playerId}`, grund: "sitzt" as const, dringlichkeit: 1 }));
    expect(mitKlubPlan(mitGeldnot, "K-REICH", kandidaten).map((k) => k.playerId)).toEqual([geld, offen]);
    expect(mitKlubPlan(spielstand(), "K-REICH", kandidaten)).toBe(kandidaten);
    // Der Plan kann älter sein: wer inzwischen verletzt ist, wird nicht mehr verkauft.
    const verletzt: GameState = { ...mitGeldnot, seasonState: { ...mitGeldnot.seasonState, playerAvailabilityState: [{ playerId: geld, teamId: "K-REICH", injuryStatus: "injured" }] as never } };
    expect(mitKlubPlan(verletzt, "K-REICH", kandidaten).map((k) => k.playerId)).not.toContain(geld);
  });
});
