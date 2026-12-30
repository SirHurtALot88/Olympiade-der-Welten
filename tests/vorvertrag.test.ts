/**
 * VORVERTRAG (22.12., Stempel `vorvertrag`, Doku `docs/regeln/vorvertrag.md`): auslaufende Spieler werden ab Saisonmitte direkt angesprochen, waehlen zwischen
 * Angeboten und eigenem Klub und wechseln im Vertrags-Tick direkt (keine Abloese, nie vereinslos).
 */
import { describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  vorschau: (_p: Record<string, unknown>): Record<string, unknown> => ({}),
  /** Gehaltsbudget des Vorstands; `null` = ungedeckelt. */
  budget: null as number | null,
  /** Tiefster vorhergesagter Kassenstand bis nach der Abrechnung. */
  tief: Infinity,
}));

vi.mock("@/lib/finance/saison-kredit", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  kassenPrognose: () => ({ kasse: 0, tief: dienst.tief, naechster: null }),
}));

vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  previewLocalTransfermarktBuy: (params: Record<string, unknown>) => dienst.vorschau(params),
  kaufAntwortDesSpielers: (params: Record<string, unknown>) => dienst.vorschau(params),
}));
vi.mock("@/lib/finance/vorstand-budgetfreigabe", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  kaufRahmen: () => ({ gedeckelt: dienst.budget != null, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: 0, grenzeFuer: () => ({ fee: 0, salary: 0 }), stand: { gehalt: { gesamt: dienst.budget } } }),
}));

import { computeSeasonEndContractTick } from "@/lib/contracts/contract-renewal-service";
import type { GameState, Player, RosterEntry, Team, VorvertragRecord } from "@/lib/data/olyDataTypes";
import { resolveInboxLane } from "@/lib/foundation/inbox-lanes";
import { haeltSpieltagAuf } from "@/lib/foundation/inbox-postfach";
import { buildVorvertragMeldungen } from "@/lib/foundation/inbox-vorvertraege";
import { vorvertragAltersGrenze } from "@/lib/market/vorvertrag-alter";
import { entscheideVorvertraege, faelligeSpieler, kiLegtNach, legeVorvertragAn, vergeheAbschluss, vorvertragWunsch } from "@/lib/market/vorvertrag";
import { konkurrenzSatz, konkurrenzVorvertrag } from "@/lib/market/konkurrenz";
import { pronomen } from "@/lib/text/pronomen";
import {
  legeAuslandVorvertragAn,
  vorvertragFensterOffen,
  vorvertragHandgeldReserviert,
  vorvertragPunkte,
  vorvertragVerlaengerungsSperre,
  vorvertragZugesagt,
} from "@/lib/market/vorvertrag-lesen";
import { vorvertraegeAbschliessen, vorvertragVollzug } from "@/lib/market/vorvertrag-vollzug";
import { legeAngebotAn } from "@/lib/market/angebot-vorgang";
import type { PersistedSaveGame } from "@/lib/persistence/types";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);

function team(teamId: string, mensch = false): Team {
  return { teamId, shortCode: teamId, name: `Team ${teamId}`, budget: 100, cash: 100, identityId: teamId, humanControlled: mensch, rosterLimit: 14, logoPath: null };
}

function spieler(id: string): Player {
  return {
    id, name: id, rating: 80, marketValue: 30, salaryDemand: 5, displayMarketValue: 30, displaySalary: 5, className: "Hero", race: "Human", alignment: "N", gender: "f",
    subclasses: [], traitsPositive: [], traitsNegative: [], coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, preferredDisciplineIds: [], disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 }, fatigue: 0, form: 0, potential: 0,
  } as unknown as Player;
}

function kader(playerId: string, teamId: string, contractLength = 1): RosterEntry {
  return { id: `roster:${teamId}:${playerId}`, teamId, playerId, contractLength, salary: 5, upkeep: 5, purchasePrice: 20, currentValue: 30, joinedSeasonId: "season-1" } as RosterEntry;
}

function zustand(gespielt: number, vorvertraege: VorvertragRecord[] = []): GameState {
  const teams = [team("A"), team("B", true)];
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", name: "Saison 2", year: 2027, currentMatchday: gespielt + 1, matchdayIds: MD },
    matchdayState: { matchdayId: MD[Math.min(gespielt, 19)], status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: {},
      matchdayResults: MD.slice(0, gespielt).map((matchdayId) => ({ seasonId: "season-2", matchdayId })),
      vorvertrag: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
      transferMitte: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
      teamControlSettings: {
        A: { teamId: "A", controlMode: "ai", ownerId: "ai", ownerSlot: "ai", displayLabel: "A" },
        B: { teamId: "B", controlMode: "manual", ownerId: "user_local", ownerSlot: "user", displayLabel: "B" },
      },
      vorvertraege,
    },
    teams,
    teamIdentities: [],
    players: [spieler("p1"), spieler("p2"), spieler("p3")],
    disciplines: [],
    rosters: [kader("p1", "A"), kader("p2", "B"), kader("p3", "B", 3)],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerProgressionEvents: [],
    logs: [],
    mappingReport: { warnings: [] },
  } as unknown as GameState;
}

function record(extra: Partial<VorvertragRecord> & Pick<VorvertragRecord, "id" | "playerId" | "vonTeamId" | "zielTeamId">): VorvertragRecord {
  return {
    seasonId: "season-2", anbieterart: "mensch", gehalt: 8, laufzeit: 3, handgeld: null, referenzGehalt: 5, punkte: 100, abschluesse: 0, erstelltSpieltag: 10, status: "offen", ...extra,
  };
}

const save = (gameState: GameState) => ({ saveId: "vorvertrag-test", name: "t", status: "active", createdAt: "", updatedAt: "", gameState }) as PersistedSaveGame;

describe("vorvertrag: Fenster", () => {
  it("oeffnet nach der Saisonmitte und schliesst mit dem letzten Spieltag; ohne Stempel nie", () => {
    expect(vorvertragFensterOffen(zustand(9))).toBe(false);
    expect(vorvertragFensterOffen(zustand(10))).toBe(true);
    expect(vorvertragFensterOffen(zustand(19))).toBe(true);
    expect(vorvertragFensterOffen(zustand(20))).toBe(false);
    const alt = zustand(12);
    delete (alt.seasonState as { vorvertrag?: unknown }).vorvertrag;
    expect(vorvertragFensterOffen(alt)).toBe(false);
  });
});

describe("vorvertrag: Angebot", () => {
  const eingabe = { saveId: "s", zielTeamId: "B", playerId: "p1", gehalt: 6, laufzeit: 3 };

  it("nimmt nur, was er annehmen wuerde, je Team und Spieler einmal", () => {
    dienst.vorschau = () => ({ verdict: "counter_money", acceptanceScore: 60, expectedSalary: 7, salary: 5 });
    expect(legeVorvertragAn(zustand(12), eingabe)).toEqual({ ok: false, grund: "gehalt_zu_niedrig", erwartet: 7 });
    dienst.vorschau = () => ({ verdict: "accept", acceptanceScore: 60, expectedSalary: 6, salary: 5 });
    const ok = legeVorvertragAn(zustand(12), eingabe);
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.angebot).toMatchObject({ vonTeamId: "A", zielTeamId: "B", status: "offen", punkte: vorvertragPunkte(60, 6, 5) });
    expect(ok.gameState.teams).toEqual(zustand(12).teams);
    expect(legeVorvertragAn(ok.gameState, eingabe)).toMatchObject({ ok: false, grund: "schon_angeboten" });
  });

  it("fragt die Forderung fuer seine Wunschlaufzeit ab, nicht fuer die Standardlaenge der Vorschau", () => {
    dienst.vorschau = (p) => {
      const laufzeit = (p.contractLength as number | undefined) ?? 2;
      return { contractLength: laufzeit, laufzeitForderung: { wunsch: 3 }, expectedSalary: laufzeit === 3 ? 27 : 37, salary: 28 };
    };
    expect(vorvertragWunsch(zustand(12), "s", "B", "p1")).toMatchObject({ gehalt: 27, laufzeit: 3 });
  });

  it("vor der Saisonmitte, eigener Spieler und laufender Vertrag: nein", () => {
    dienst.vorschau = () => ({ verdict: "accept", acceptanceScore: 60, expectedSalary: 6, salary: 5 });
    expect(legeVorvertragAn(zustand(9), eingabe)).toMatchObject({ ok: false, grund: "kein_fenster" });
    expect(legeVorvertragAn(zustand(12), { ...eingabe, playerId: "p2" })).toMatchObject({ ok: false, grund: "eigenes_team" });
    expect(legeVorvertragAn(zustand(12), { ...eingabe, zielTeamId: "A", playerId: "p3" })).toMatchObject({ ok: false, grund: "nicht_ansprechbar" });
  });

  it("Gehalt zaehlt gegen das Budget der naechsten Saison: auslaufende Vertraege werden frei", () => {
    dienst.vorschau = () => ({ verdict: "accept", acceptanceScore: 60, expectedSalary: 6, salary: 5 });
    // B hat p2 (laeuft aus, zaehlt nicht) und p3 (laeuft weiter, 5): 5 + 6 passt in 11, nicht in 10.
    dienst.budget = 11;
    expect(legeVorvertragAn(zustand(12), eingabe).ok).toBe(true);
    dienst.budget = 10;
    expect(legeVorvertragAn(zustand(12), eingabe)).toMatchObject({ ok: false, grund: "vorstand_gehalt" });
    dienst.budget = null;
  });

  it("Auslandsklub: nur mit mindestens dem heutigen Gehalt", () => {
    const basis = { klubId: "w1", klubName: "Klub Fern", playerId: "p2", mw: 30, laufzeit: 2 };
    expect(legeAuslandVorvertragAn(zustand(12), { ...basis, gehalt: 4 }).seasonState.vorvertraege).toEqual([]);
    const mit = legeAuslandVorvertragAn(zustand(12), { ...basis, gehalt: 8 });
    expect(mit.seasonState.vorvertraege).toHaveLength(1);
    expect(mit.seasonState.vorvertraege?.[0]).toMatchObject({ zielTeamId: "w1", ausland: { name: "Klub Fern", mw: 30 }, status: "offen" });
  });
});

describe("vorvertrag: Extra-Handgeld und Nachbessern", () => {
  const eingabe = { saveId: "s", zielTeamId: "B", playerId: "p1", gehalt: 6, laufzeit: 3 };
  const mitRegel = (gs: GameState) => {
    (gs.seasonState as Record<string, unknown>).handgeldRegel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] };
    (gs.seasonState as Record<string, unknown>).handgeldAufschlag = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] };
    return gs;
  };

  it("zaehlt in Kasse und Punkten, ein neues Angebot ersetzt das alte und behaelt die Bedenkzeit", () => {
    const gesehen: unknown[] = [];
    dienst.vorschau = (p) => {
      gesehen.push(p.handgeldAufschlag);
      return { verdict: "accept", acceptanceScore: 60, expectedSalary: 6, salary: 5 };
    };
    const ohne = legeVorvertragAn(mitRegel(zustand(12)), eingabe);
    expect(ohne.ok).toBe(true);
    if (!ohne.ok) return;
    const vergangen = vergeheAbschluss(ohne.gameState);
    const mit = legeVorvertragAn(vergangen, { ...eingabe, handgeldAufschlag: 4 });
    expect(mit.ok).toBe(true);
    if (!mit.ok) return;
    expect(gesehen.at(-1)).toBe(4);
    expect(mit.gameState.seasonState.vorvertraege).toHaveLength(1);
    expect(mit.angebot.handgeldAufschlag).toBe(4);
    expect(mit.angebot.handgeld?.betrag).toBe((ohne.angebot.handgeld?.betrag ?? 0) + 4);
    expect(mit.angebot.punkte).toBeGreaterThan(ohne.angebot.punkte);
    expect(mit.angebot.abschluesse).toBe(1);
    expect(vorvertragHandgeldReserviert(mit.gameState, "B")).toBe(mit.angebot.handgeld?.betrag);
  });

  it("muss gedeckt sein; lehnt er das neue ab, bleibt das alte liegen", () => {
    dienst.vorschau = () => ({ verdict: "accept", acceptanceScore: 60, expectedSalary: 6, salary: 5 });
    expect(legeVorvertragAn(mitRegel(zustand(12)), { ...eingabe, handgeldAufschlag: 500 })).toMatchObject({ ok: false, grund: "budget_reicht_nicht" });
    const erstes = legeVorvertragAn(mitRegel(zustand(12)), eingabe);
    expect(erstes.ok).toBe(true);
    if (!erstes.ok) return;
    dienst.vorschau = () => ({ verdict: "counter_money", acceptanceScore: 60, expectedSalary: 9, salary: 5 });
    expect(legeVorvertragAn(erstes.gameState, { ...eingabe, gehalt: 5 })).toMatchObject({ ok: false, grund: "gehalt_zu_niedrig" });
    expect(erstes.gameState.seasonState.vorvertraege).toHaveLength(1);
  });

  it("ohne Stempel: kein Extra und kein Nachbessern", () => {
    dienst.vorschau = () => ({ verdict: "accept", acceptanceScore: 60, expectedSalary: 6, salary: 5 });
    const erstes = legeVorvertragAn(zustand(12), { ...eingabe, handgeldAufschlag: 4 });
    expect(erstes.ok).toBe(true);
    if (!erstes.ok) return;
    expect(erstes.angebot.handgeldAufschlag).toBeUndefined();
    expect(legeVorvertragAn(erstes.gameState, eingabe)).toMatchObject({ ok: false, grund: "schon_angeboten" });
  });

  it("die KI legt hoechstens einmal nach, nur wenn sie hinten liegt und dreifach gedeckt ist", () => {
    dienst.vorschau = () => ({ verdict: "accept", acceptanceScore: 60, expectedSalary: 6, salary: 5 });
    const liste = [
      record({ id: "v1", playerId: "p2", vonTeamId: "B", zielTeamId: "A", punkte: 90, anbieterart: "ki", gehalt: 6 }),
      record({ id: "v2", playerId: "p2", vonTeamId: "B", zielTeamId: "w1", punkte: 120, ausland: { name: "Klub Fern", mw: 30 }, anbieterart: "ki" }),
    ];
    const gs = mitRegel(zustand(12, liste));
    const nach = kiLegtNach(gs, "s");
    const a = nach.seasonState.vorvertraege?.find((v) => v.zielTeamId === "A");
    // Ob dieser Klub nachlegt, haengt am festen Los (rund jeder zweite); wenn ja, dann genau einmal.
    if (a?.nachgelegt) {
      expect(a.handgeldAufschlag).toBeGreaterThan(0);
      expect(kiLegtNach(nach, "s")).toBe(nach);
    } else {
      expect(nach).toBe(gs);
    }
    const arm = mitRegel(zustand(12, liste));
    arm.teams[0] = { ...arm.teams[0]!, cash: 1 };
    expect(kiLegtNach(arm, "s").seasonState.vorvertraege).toEqual(liste);
  });
});

describe("vorvertrag: Konkurrenz", () => {
  const liste = () => [
    record({ id: "v1", playerId: "p1", vonTeamId: "A", zielTeamId: "B", punkte: 100, gehalt: 6, anbieterart: "mensch" }),
    record({ id: "v2", playerId: "p1", vonTeamId: "A", zielTeamId: "w1", punkte: 130, gehalt: 9, ausland: { name: "Klub Fern", mw: 30 }, anbieterart: "ki" }),
  ];

  it("nennt Klubs, verraet nie ihren Betrag und sagt, wer vorn liegt", () => {
    const k = konkurrenzVorvertrag(zustand(12, liste()), "B", "p1")!;
    expect(k).toMatchObject({ namen: ["Klub Fern"], weitere: 0, andereVorn: true, tendenz: "Ein anderes Angebot liegt höher." });
    expect(JSON.stringify(k)).not.toContain("9");
    expect(konkurrenzSatz(k, pronomen("f"))).toBe("Klub Fern bietet auch für sie.");
    expect(konkurrenzVorvertrag(zustand(12, liste().slice(0, 1)), "B", "p1")).toBeNull();
  });

  it("macht aus dem eigenen Angebot eine Aufgabe unter Handeln", () => {
    const gs = zustand(12, liste());
    const m = buildVorvertragMeldungen({ saveId: "s", gameState: gs, team: gs.teams[1]!, createdAt: "jetzt" }).find((x) => x.playerId === "p1")!;
    expect([m.status, m.title, resolveInboxLane(m), haeltSpieltagAuf(m)]).toEqual(["open", "Konkurrenz um p1", "act", false]);
    const allein = zustand(12, liste().slice(0, 1));
    const still = buildVorvertragMeldungen({ saveId: "s", gameState: allein, team: allein.teams[1]!, createdAt: "jetzt" }).find((x) => x.playerId === "p1")!;
    expect(still.status).toBe("done");
  });
});

describe("vorvertrag: Entscheidung", () => {
  const offene = () => [
    record({ id: "v1", playerId: "p2", vonTeamId: "B", zielTeamId: "A", punkte: 90, anbieterart: "ki" }),
    record({ id: "v2", playerId: "p2", vonTeamId: "B", zielTeamId: "w1", punkte: 120, ausland: { name: "Klub Fern", mw: 30 }, anbieterart: "ki" }),
  ];

  it("entscheidet nach zwei Abschluessen fuer die hoechsten Punkte, genau einmal", () => {
    const eins = vergeheAbschluss(zustand(12, offene()));
    expect(faelligeSpieler(eins)).toEqual([]);
    expect(entscheideVorvertraege(eins)).toBe(eins);
    const zwei = vergeheAbschluss(eins);
    const fertig = entscheideVorvertraege(zwei);
    expect(fertig.seasonState.vorvertraege?.map((v) => [v.id, v.status])).toEqual([
      ["v1", "abgelehnt"],
      ["v2", "zugesagt"],
    ]);
    expect(vorvertragZugesagt(fertig, "p2")?.id).toBe("v2");
    expect(entscheideVorvertraege(vergeheAbschluss(fertig)).seasonState.vorvertraege).toEqual(fertig.seasonState.vorvertraege);
  });

  it("entscheidet vor dem letzten Spieltag sofort", () => {
    expect(faelligeSpieler(zustand(19, offene()))).toEqual(["p2"]);
  });

  it("Verlaengerung durch den eigenen Klub: Angebot verfaellt", () => {
    const gs = zustand(12, offene());
    gs.rosters[1] = kader("p2", "B", 3);
    expect(vergeheAbschluss(gs).seasonState.vorvertraege?.every((v) => v.status === "abgelehnt" && v.grund === "verlaengert")).toBe(true);
  });

  it("Sperre fuer die Verlaengerung: schlechteres Angebot bzw. schon unterschrieben", () => {
    const gs = zustand(12, offene());
    expect(vorvertragVerlaengerungsSperre(gs, "p2", { wechselwille: 50, gehalt: 5 })).toBe("vorvertrag_besseres_angebot");
    expect(vorvertragVerlaengerungsSperre(gs, "p2", { wechselwille: 50, gehalt: 12 })).toBeNull();
    const unterschrieben = zustand(12, [record({ id: "v3", playerId: "p2", vonTeamId: "B", zielTeamId: "A", status: "zugesagt" })]);
    expect(vorvertragVerlaengerungsSperre(unterschrieben, "p2", { wechselwille: 90, gehalt: 50 })).toBe("vorvertrag_unterschrieben");
  });

  it("der Mensch bekommt eine offene Meldung, solange ein fremdes Angebot liegt", () => {
    const gs = zustand(12, offene());
    const meldungen = buildVorvertragMeldungen({ saveId: "s", gameState: gs, team: gs.teams[1]!, createdAt: "jetzt" });
    // Gebuendelt, mit Frist, unter „Handeln“, ohne den Spieltag aufzuhalten.
    expect(meldungen.map((m) => [m.status, m.title, resolveInboxLane(m), haeltSpieltagAuf(m)])).toEqual([["open", "2 Klubs wollen p2", "act", false]]);
    expect(meldungen[0]?.description).toContain("Sie entscheidet nach Spieltag 14.");
  });
});

describe("vorvertrag: Alter", () => {
  it("Alte und Spieler im Abbau: weniger Aufschlag, kuerzere Laufzeit", () => {
    expect(vorvertragAltersGrenze(24, false)).toEqual({ faktor: 1.6, maxLaufzeit: 5 });
    expect(vorvertragAltersGrenze(33, false)).toEqual({ faktor: 1.05, maxLaufzeit: 2 });
    expect(vorvertragAltersGrenze(37, true)).toEqual({ faktor: 0.855, maxLaufzeit: 1 });
    expect(vorvertragAltersGrenze(null, false)).toEqual({ faktor: 1.6, maxLaufzeit: 5 });
  });
});

describe("vorvertrag: Wechsel im Vertrags-Tick", () => {
  const zusagen = () => [
    record({ id: "v1", playerId: "p1", vonTeamId: "A", zielTeamId: "B", status: "zugesagt", handgeld: { betrag: 4, proJahr: 1.33, laufzeit: 3 } }),
    record({ id: "v2", playerId: "p2", vonTeamId: "B", zielTeamId: "A", status: "zugesagt" }),
  ];
  const endstand = () => {
    const gs = zustand(20, zusagen());
    return { ...gs, gamePhase: "season_end_management" } as GameState;
  };

  it("wechselt direkt und abloesefrei: Kasse nur um das Handgeld, nie vereinslos, nie doppelt", () => {
    expect(vorvertragHandgeldReserviert(endstand(), "B")).toBe(4);
    const tick = computeSeasonEndContractTick(save(endstand()));
    const nach = tick.gameState;
    expect(nach.teams.map((t) => [t.teamId, t.cash])).toEqual([
      ["A", 100],
      ["B", 96],
    ]);
    const kaderVon = (playerId: string) => nach.rosters.filter((r) => r.playerId === playerId);
    expect(kaderVon("p1")).toHaveLength(1);
    expect(kaderVon("p1")[0]).toMatchObject({ teamId: "B", contractLength: 3, salary: 8, purchasePrice: 0 });
    expect(kaderVon("p2")).toHaveLength(1);
    expect(kaderVon("p2")[0]).toMatchObject({ teamId: "A", contractLength: 3 });
    expect(kaderVon("p2")[0]?.contractStatus).not.toBe("renewal_pending");
    const verlauf = nach.transferHistory.filter((h) => h.source === "vorvertrag");
    expect(verlauf.map((h) => [h.playerId, h.transferType, h.fee]).sort()).toEqual([
      ["p1", "buy", 0],
      ["p1", "contract_exit", 0],
      ["p2", "buy", 0],
      ["p2", "contract_exit", 0],
    ]);
    expect(nach.seasonState.vorvertraege?.map((v) => v.status)).toEqual(["vollzogen", "vollzogen"]);
    const nochmal = computeSeasonEndContractTick(save(nach));
    expect(nochmal.alreadyApplied).toBe(true);
    expect(nochmal.gameState).toBe(nach);
  });

  it("zum Auslandsklub: aus dem Kader, in die Welt, ohne Geld", () => {
    const gs = {
      ...zustand(20, [record({ id: "v4", playerId: "p2", vonTeamId: "B", zielTeamId: "w1", status: "zugesagt", ausland: { name: "Klub Fern", mw: 30 } })]),
      schattenWelt: { teams: [{ id: "w1", k: "eu", kasse: 50, spieler: [] }] },
    } as unknown as GameState;
    const vollzug = vorvertragVollzug(gs, gs.rosters[1]!, { eventId: "e", timestamp: "t", controlMode: "manual" });
    expect(vollzug?.eintrag).toBeNull();
    expect(vollzug?.history.map((h) => [h.transferType, h.fee, h.toTeamId])).toEqual([["contract_exit", 0, null]]);
    const nach = vorvertraegeAbschliessen(gs, [vollzug!]);
    expect(nach.schattenWelt?.teams[0]?.kasse).toBe(50);
    expect(nach.schattenWelt?.teams[0]?.spieler.map((v) => v.p)).toEqual(["p2"]);
    expect(nach.seasonState.vorvertraege?.[0]?.status).toBe("vollzogen");
  });
});

describe("Vorvertrag: keine Abloese im letzten Vertragsjahr", () => {
  it("ein Angebot an den Klub wird abgelehnt, bei laengerem Vertrag nicht aus diesem Grund", () => {
    const basis = zustand(11);
    const stand = { ...basis, seasonState: { ...basis.seasonState, angebotVorgang: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] } } } as GameState;
    const angebot = (s: GameState) => legeAngebotAn(s, { kaeuferTeamId: "B", playerId: "p1", betrag: 20 });
    expect(angebot(stand)).toEqual({ ok: false, grund: "vertrag_endet" });
    const laenger = { ...stand, rosters: stand.rosters.map((r) => (r.playerId === "p1" ? { ...r, contractLength: 3 } : r)) };
    expect(angebot(laenger)).not.toEqual({ ok: false, grund: "vertrag_endet" });
  });

  it("mit normalPreis bis zum Winterfenster auch gegen Abloese, danach oder nach Zusage nur noch per Vorvertrag", () => {
    const mit = (gespielt: number, vorvertraege: VorvertragRecord[] = []) => {
      const basis = zustand(gespielt, vorvertraege);
      const stempel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" as const }] };
      return { ...basis, seasonState: { ...basis.seasonState, angebotVorgang: stempel, normalPreis: { ...stempel, ursprung: "neu" } } } as GameState;
    };
    const angebot = (s: GameState) => legeAngebotAn(s, { kaeuferTeamId: "B", playerId: "p1", betrag: 20 });
    expect(angebot(mit(8))).not.toEqual({ ok: false, grund: "vertrag_endet" }); // Winterfenster noch vor uns
    expect(angebot(mit(10))).not.toEqual({ ok: false, grund: "vertrag_endet" }); // Winterfenster offen
    expect(angebot(mit(11))).toEqual({ ok: false, grund: "vertrag_endet" });
    const zugesagt = { id: "v1", seasonId: "season-2", playerId: "p1", teamId: "B", vonTeamId: "A", gehalt: 5, laufzeit: 2, status: "zugesagt" } as unknown as VorvertragRecord;
    expect(angebot(mit(8, [zugesagt]))).toEqual({ ok: false, grund: "vertrag_endet" });
  });
});

describe("vorvertrag: Handgeld der KI nach allen Zahlungen", () => {
  const eingabe = { saveId: "s", zielTeamId: "A", playerId: "p2", gehalt: 6, laufzeit: 3, anbieterart: "ki" as const, handgeldAufschlag: 4 };
  const stand = (klubPlan: boolean) => {
    const gs = zustand(12);
    const state = gs.seasonState as Record<string, unknown>;
    state.handgeldRegel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] };
    state.handgeldAufschlag = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] };
    if (klubPlan) state.klubPlanRegel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
    return gs;
  };

  it("lehnt ab, wenn die Prognose bis zum Wechsel das Handgeld nicht deckt; alte Spiele und Menschen wie bisher", () => {
    dienst.vorschau = () => ({ verdict: "accept", acceptanceScore: 60, expectedSalary: 6, salary: 5 });
    dienst.tief = -3;
    expect(legeVorvertragAn(stand(true), eingabe)).toEqual({ ok: false, grund: "budget_reicht_nicht" });
    expect(legeVorvertragAn(stand(false), eingabe).ok).toBe(true);
    expect(legeVorvertragAn(stand(true), { ...eingabe, anbieterart: "mensch" }).ok).toBe(true);
    dienst.tief = Infinity;
    expect(legeVorvertragAn(stand(true), eingabe).ok).toBe(true);
  });
});
