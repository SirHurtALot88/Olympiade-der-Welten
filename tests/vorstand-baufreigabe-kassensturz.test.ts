/**
 * VORSTAND-BAUFREIGABE (13.12.): Kassensturz nach Spieltag 5/10/15, Baufreigabe im Vorstands-Stand, Zahlweg der Gebaeude, Bauen in der Saison.
 * Fixture: Saison 2 mit 20 Spieltagen, je Spieltag +1,5 C auf der Kasse (Ledger), die erwartete Spieltag-Buchung ist auf +1,5 C festgelegt.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/finanzen-je-spieltag-erwartung", () => ({
  erwarteteSpieltagBuchung: () => ({ netto: 1.5 }),
}));

import type { GameState, Player, RosterEntry, SpieltagFinanzBuchung, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import {
  bucheKassensturzNachSpieltag,
  kassensturzNachSpieltag,
  kassensturzSpieltage,
  rechneKassensturz,
  vorschauNaechsterKassensturz,
} from "@/lib/finance/vorstand-baufreigabe-kassensturz";
import { berechneVorstandBudgetStand, pruefeGebaeudeGegenStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { baufreigabeWirktFuer } from "@/lib/resolve/vorstand-baufreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const MD = Array.from({ length: 20 }, (_, i) => `season-2-matchday-${i + 1}`);

const team = (teamId: string, cash: number): Team =>
  ({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: cash, cash, identityId: teamId, humanControlled: teamId !== "K-1", rosterLimit: 14, logoPath: null }) as Team;
const identity = (teamId: string, boardConfidence: number): TeamIdentity =>
  ({ teamId, playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 11 }) as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0, potential: 0 }) as unknown as Player;

function ledger(teamId: string, tage: number, delta = 1.5): SpieltagFinanzBuchung[] {
  return MD.slice(0, tage).map(
    (matchdayId, i) =>
      ({ id: `f:${matchdayId}:${teamId}`, seasonId: "season-2", matchdayId, matchdayIndex: i + 1, matchdayCount: 20, teamId, gehalt: 0, sponsorBasis: 0, gebaeudeEinnahme: 0, gebaeudeUnterhalt: 0, cashDelta: delta }) as SpieltagFinanzBuchung,
  );
}

function fixture(opts: { tage?: number; stempel?: "neu" | "alt" | null; cash?: number; vertrauen?: number; delta?: number } = {}): GameState {
  const tage = opts.tage ?? 5;
  const cash = opts.cash ?? 120;
  const stempel = opts.stempel === undefined ? "neu" : opts.stempel;
  return {
    season: { id: "season-2", name: "Season 2", year: 2027, currentMatchday: tage + 1, matchdayIds: MD },
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: {},
      matchdayResults: MD.slice(0, tage).map((matchdayId) => ({ id: `r-${matchdayId}`, seasonId: "season-2", matchdayId })),
      disciplineResults: [],
      playerDisciplinePerformances: [],
      contractEvents: [],
      seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison("season-2"), toepfeS1: "neu" },
      finanzenJeSpieltag: { seasonId: "season-2", version: "v1" },
      spieltagFinanzen: [...ledger("H-1", tage, opts.delta ?? 1.5), ...ledger("H-2", tage, -1), ...ledger("K-1", tage, 1.5)],
      vorstandBaufreigabe: stempel ? { seasonId: "season-2", wechsel: [{ ab: null, format: stempel }] } : undefined,
      boardConfidence: { "H-1": { value: opts.vertrauen ?? 7.4 }, "H-2": { value: 7.4 }, "K-1": { value: 9 } },
      facilityEvents: [],
      teamControlSettings: {
        "H-1": { teamId: "H-1", controlMode: "manual", ownerId: "user_local", displayLabel: "Chris" },
        "H-2": { teamId: "H-2", controlMode: "manual", ownerId: "ramona_local", displayLabel: "Ramona" },
        "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" },
      },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: MD[tage], status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team("H-1", cash), team("H-2", cash), team("K-1", cash)],
    teamIdentities: [identity("H-1", opts.vertrauen ?? 7.4), identity("H-2", 7.4), identity("K-1", 9)],
    players: [
      ...["H-1", "H-2", "K-1"].flatMap((teamId) => Array.from({ length: 11 }, (_, i) => spieler(`${teamId}-p${i}`))),
      ...Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`)),
    ],
    disciplines: [],
    rosters: ["H-1", "H-2", "K-1"].flatMap((teamId) =>
      Array.from({ length: 11 }, (_, i) => ({ teamId, playerId: `${teamId}-p${i}`, salary: 5, contractEndSeasonNumber: 4 }) as unknown as RosterEntry),
    ),
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerMoraleState: [],
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
}

const ENV = ["OLY_VORSTAND_BAUFREIGABE", "NEXT_PUBLIC_OLY_VORSTAND_BAUFREIGABE"] as const;
const gemerkt: Record<string, string | undefined> = {};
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

describe("Kassensturz-Termine", () => {
  it("bei 20 Spieltagen nach 5, 10 und 15; zu kurze Saisons haben keinen", () => {
    expect(kassensturzSpieltage(20)).toEqual([5, 10, 15]);
    expect(kassensturzSpieltage(4)).toEqual([]);
    const gs = fixture();
    expect(kassensturzNachSpieltag(gs, MD[4]!)).toBe(5);
    expect(kassensturzNachSpieltag(gs, MD[9]!)).toBe(10);
    expect(kassensturzNachSpieltag(gs, MD[5]!)).toBeNull();
    expect(kassensturzNachSpieltag(gs, MD[19]!)).toBeNull();
  });
});

describe("rechneKassensturz", () => {
  it("Team im Plus bekommt Quote x Erwirtschaftetes, nie ueber der Kasse ueber dem Boden", () => {
    const gs = fixture({ tage: 5 });
    const erg = rechneKassensturz(gs, "H-1");
    expect(erg.erwirtschaftet).toBeCloseTo(7.5, 1);
    expect(erg.betrag).toBeGreaterThan(0);
    expect(erg.betrag).toBeLessThanOrEqual(erg.erwirtschaftet + 1e-9);
    expect(erg.betrag).toBeLessThanOrEqual(120 - erg.sicherheitsboden + 1e-9);
    // Quote 90 % bei Vertrauen 7,4 (Fixture wie das Budget-Gespraech): Anspruch ist Quote x min(E, S).
    expect(erg.anspruch).toBeCloseTo(erg.quote * Math.min(erg.erwirtschaftet, erg.spielraum), 1);
  });

  it("Team im Minus bekommt nichts, mit Grund; der Vorstand nimmt nie etwas weg", () => {
    const gs = fixture({ tage: 5 });
    const erg = rechneKassensturz(gs, "H-2");
    expect(erg.betrag).toBe(0);
    expect(erg.grund).toMatch(/Noch kein Plus/);
  });

  it("Sparauflage (Vertrauen unter 1,5) gibt keine Gebaeude frei", () => {
    const erg = rechneKassensturz(fixture({ vertrauen: 1.2 }), "H-1");
    expect(erg.betrag).toBe(0);
    expect(erg.grund).toMatch(/Sparauflage/);
  });

  it("Vorschau nutzt dieselbe Rechnung wie die Buchung (Termin in 0 Spieltagen)", () => {
    const gs = fixture({ tage: 5 });
    const v = vorschauNaechsterKassensturz(gs, "H-1");
    expect(v?.nachSpieltag).toBe(5);
    expect(v?.inSpieltagen).toBe(0);
    expect(v?.betrag).toBe(rechneKassensturz(gs, "H-1").betrag);
  });

  it("Vorschau mitten zwischen den Terminen rechnet mit der erwarteten Spieltag-Buchung weiter", () => {
    const gs = fixture({ tage: 7 });
    const v = vorschauNaechsterKassensturz(gs, "H-1");
    expect(v?.nachSpieltag).toBe(10);
    expect(v?.inSpieltagen).toBe(3);
    expect(v?.betrag).toBeGreaterThan(rechneKassensturz(gs, "H-1").betrag);
  });
});

describe("bucheKassensturzNachSpieltag", () => {
  it("bucht nach Spieltag 5 fuer alle Teams, schreibt Grund auch bei 0 und eine Log-Zeile", () => {
    const gs = fixture({ tage: 5 });
    const { gameState, ergebnisse } = bucheKassensturzNachSpieltag(gs, MD[4]!, "2026-12-13T21:00:00Z");
    expect(ergebnisse).toHaveLength(3);
    const h1 = gameState.seasonState.vorstandBudget!["H-1"]!.baufreigabe!;
    expect(h1.termine).toHaveLength(1);
    expect(h1.summe).toBe(h1.termine[0]!.betrag);
    expect(h1.summe).toBeGreaterThan(0);
    const h2 = gameState.seasonState.vorstandBudget!["H-2"]!.baufreigabe!;
    expect(h2.summe).toBe(0);
    expect(h2.termine[0]!.grund).toMatch(/Noch kein Plus/);
    expect(gameState.logs.some((l) => /Kassensturz nach Spieltag 5/.test(l.message))).toBe(true);
  });

  it("ist idempotent: zweites Buchen desselben Spieltags aendert nichts", () => {
    const gs = fixture({ tage: 5 });
    const erst = bucheKassensturzNachSpieltag(gs, MD[4]!).gameState;
    const zweit = bucheKassensturzNachSpieltag(erst, MD[4]!);
    expect(zweit.gameState).toBe(erst);
    expect(zweit.ergebnisse).toHaveLength(0);
  });

  it("kein Termin, kein Kassensturz; Stempel alt und Notbremse bremsen", () => {
    const gs = fixture({ tage: 6 });
    expect(bucheKassensturzNachSpieltag(gs, MD[5]!).gameState).toBe(gs);
    const alt = fixture({ tage: 5, stempel: "alt" });
    expect(bucheKassensturzNachSpieltag(alt, MD[4]!).gameState).toBe(alt);
    process.env.OLY_VORSTAND_BAUFREIGABE = "aus-sofort";
    const neu = fixture({ tage: 5 });
    expect(baufreigabeWirktFuer(neu)).toBe(false);
    expect(bucheKassensturzNachSpieltag(neu, MD[4]!).gameState).toBe(neu);
  });

  it("der zweite Termin gibt nur den Zuwachs frei (kein Gummiband, nie doppelt)", () => {
    const gs5 = fixture({ tage: 5 });
    const nach5 = bucheKassensturzNachSpieltag(gs5, MD[4]!).gameState;
    const erster = nach5.seasonState.vorstandBudget!["H-1"]!.baufreigabe!.summe;
    // Spielstand rueckt auf Spieltag 10 vor: Ledger und Ergebnisse bis 10, Kasse waechst mit.
    const gs10 = fixture({ tage: 10, cash: 120 + 7.5 });
    const mit = {
      ...gs10,
      seasonState: { ...gs10.seasonState, vorstandBudget: nach5.seasonState.vorstandBudget },
    } as GameState;
    const nach10 = bucheKassensturzNachSpieltag(mit, MD[9]!).gameState;
    const z = nach10.seasonState.vorstandBudget!["H-1"]!.baufreigabe!;
    expect(z.termine).toHaveLength(2);
    expect(z.summe).toBeGreaterThanOrEqual(erster);
    expect(z.termine[1]!.betrag).toBeCloseTo(z.summe - erster, 1);
    expect(z.termine[1]!.betrag).toBeGreaterThanOrEqual(0);
  });
});

describe("Baufreigabe im Vorstands-Stand und Zahlweg", () => {
  function mitFreigabe(betrag: number, gebaeudeBisher = 0, gs: GameState = fixture({ tage: 5 })): GameState {
    return {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        vorstandBudget: {
          ...(gs.seasonState.vorstandBudget ?? {}),
          "H-1": {
            seasonId: "season-2",
            umschichtung: 0,
            ruecklageAngezapft: 0,
            vertrauensKosten: 0,
            alleAufEineKarte: null,
            protokoll: [],
            baufreigabe: { summe: betrag, gebaeudeBisher, termine: [] },
          },
        },
      },
    } as GameState;
  }

  it("ohne Kassensturz ist die Baufreigabe 0 und der Stand bit-gleich zu vorher", () => {
    const stand = berechneVorstandBudgetStand(fixture({ tage: 5 }), "H-1");
    expect(stand.bau).toMatchObject({ gesamt: 0, verbaut: 0, offen: 0, nutzbar: 0 });
  });

  it("eine Baufreigabe wird nutzbar und erlaubt einen Bau, den der Topf allein nicht traegt", () => {
    const gs = fixture({ tage: 5 });
    const ohne = berechneVorstandBudgetStand(gs, "H-1");
    const kosten = ohne.investition.frei + 2;
    expect(pruefeGebaeudeGegenStand(ohne, "H-1", kosten).ok).toBe(false);
    const mit = berechneVorstandBudgetStand(mitFreigabe(6, 0, gs), "H-1");
    expect(mit.bau.gesamt).toBe(6);
    expect(mit.bau.nutzbar).toBeGreaterThan(0);
    expect(mit.bau.nutzbar).toBeLessThanOrEqual(6);
    // Der Topf selbst waechst nicht: Kaeufe bleiben so frei wie zuvor.
    expect(mit.investition.frei).toBeCloseTo(ohne.investition.frei, 2);
    expect(pruefeGebaeudeGegenStand(mit, "H-1", ohne.investition.frei + Math.min(2, mit.bau.nutzbar)).ok).toBe(true);
  });

  it("Gebaeude zahlen zuerst aus der Baufreigabe: ein Bau nach der Freigabe senkt die offene Freigabe, nicht den Topf", () => {
    const gs = mitFreigabe(6, 0, fixture({ tage: 5 }));
    const vorher = berechneVorstandBudgetStand(gs, "H-1");
    const gebaut = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        facilityEvents: [{ eventId: "e1", seasonId: "season-2", teamId: "H-1", facilityId: "scouting_office", previousLevel: 0, nextLevel: 1, cost: 2.5, timestamp: "t", source: "facility_build_started" }],
      },
    } as unknown as GameState;
    const nachher = berechneVorstandBudgetStand(gebaut, "H-1");
    expect(nachher.bau.verbaut).toBe(2.5);
    expect(nachher.bau.offen).toBeCloseTo(vorher.bau.offen - 2.5, 5);
    expect(nachher.investition.ausgegeben).toBeCloseTo(vorher.investition.ausgegeben, 5);
  });

  it("ein Bau aus dem Ueberschuss (Stempel gebaeudeUeberschuss) verbraucht weder Baufreigabe noch Topf: Kasse sinkt, Topf und Freigabe bleiben", () => {
    const gs = mitFreigabe(6, 0, fixture({ tage: 5 }));
    const vorher = berechneVorstandBudgetStand(gs, "H-1");
    const gebaut = {
      ...gs,
      teams: gs.teams.map((t) => (t.teamId === "H-1" ? { ...t, cash: (t.cash ?? 0) - 2.5 } : t)),
      seasonState: {
        ...gs.seasonState,
        facilityEvents: [{ eventId: "e1", seasonId: "season-2", teamId: "H-1", facilityId: "fan_shop", previousLevel: 0, nextLevel: 1, cost: 2.5, timestamp: "t", source: "manual_facility_upgrade", ausUeberschuss: "fanshop" }],
      },
    } as unknown as GameState;
    const nachher = berechneVorstandBudgetStand(gebaut, "H-1");
    expect(nachher.bau.verbaut).toBe(0);
    expect(nachher.bau.offen).toBeCloseTo(vorher.bau.offen, 5);
    expect(nachher.investition.ausgegeben).toBeCloseTo(vorher.investition.ausgegeben, 5);
    expect(nachher.investition.frei).toBeCloseTo(vorher.investition.frei, 5);
  });

  it("ein Bau VOR der ersten Freigabe zahlt nie rueckwirkend aus ihr (gebaeudeBisher)", () => {
    const gs = mitFreigabe(6, 2.5, fixture({ tage: 5 }));
    const gebaut = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        facilityEvents: [{ eventId: "e0", seasonId: "season-2", teamId: "H-1", facilityId: "scouting_office", previousLevel: 0, nextLevel: 1, cost: 2.5, timestamp: "t", source: "facility_build_started" }],
      },
    } as unknown as GameState;
    const stand = berechneVorstandBudgetStand(gebaut, "H-1");
    expect(stand.bau.verbaut).toBe(0);
    expect(stand.bau.offen).toBe(6);
  });

  it("nutzbar bleibt ueber dem Sicherheitsboden: kaum Kasse = kaum nutzbare Freigabe", () => {
    const gs = mitFreigabe(50, 0, fixture({ tage: 5, cash: 30 }));
    const stand = berechneVorstandBudgetStand(gs, "H-1");
    const cash = 30;
    expect(cash - stand.investition.frei - stand.bau.nutzbar).toBeGreaterThanOrEqual(stand.bau.sicherheitsboden - 0.02);
    expect(stand.bau.nutzbar).toBeLessThanOrEqual(Math.max(0, cash - stand.investition.frei - stand.bau.sicherheitsboden) + 0.02);
  });

  it("die Notbremse blendet eine gebuchte Baufreigabe sofort aus", () => {
    const gs = mitFreigabe(6, 0, fixture({ tage: 5 }));
    process.env.OLY_VORSTAND_BAUFREIGABE = "aus-sofort";
    expect(berechneVorstandBudgetStand(gs, "H-1").bau).toMatchObject({ gesamt: 0, nutzbar: 0 });
  });
});

describe("Bauen zwischen den Spieltagen", () => {
  it("mit Regel ist facility_build in der laufenden Saison offen, Wartung und Rueckbau (facility_apply) nicht", () => {
    const gs = fixture({ tage: 5 });
    expect(evaluateGamePhaseAction(gs, "facility_build").allowed).toBe(true);
    expect(evaluateGamePhaseAction(gs, "facility_apply").allowed).toBe(false);
  });

  it("ohne Regel (Stempel alt) bleibt Bauen im Management-Fenster", () => {
    const gs = fixture({ tage: 5, stempel: "alt" });
    expect(evaluateGamePhaseAction(gs, "facility_build").allowed).toBe(false);
  });

  it("waehrend der Saisonabrechnung wird nie gebaut", () => {
    const gs = { ...fixture({ tage: 5 }), gamePhase: "season_review" } as GameState;
    expect(evaluateGamePhaseAction(gs, "facility_build").allowed).toBe(false);
  });
});
