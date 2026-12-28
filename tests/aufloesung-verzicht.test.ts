import { afterEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { uebernehmeServerKassen } from "@/lib/finance/nebel-kasse-filter";
import { mitVerzichtStand } from "@/lib/market/verzicht-stand";
import { aufloesungMitVerzicht, verzichtFuer } from "@/lib/market/aufloesung-verzicht";
import { acceptContractDissolution, buildContractDissolutionOffers, declineContractDissolution } from "@/lib/morale/contract-dissolution-service";
import { stempleAufloesungOhneMarktwertNeuesSpiel } from "@/lib/resolve/aufloesung-ohne-marktwert";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE, ruesteMenschenTeileNach, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";
import { stempleVertragAufloesenNeuesSpiel } from "@/lib/resolve/vertrag-aufloesen";

const MD = ["md-1", "md-2", "md-3", "md-4", "md-5", "md-6", "md-7", "md-8", "md-9", "md-10"];

type Lage = { moral: number; einsaetze?: number; bindung?: number; kasse?: number; angebot?: number; abgelehnt?: boolean; teile?: readonly string[] };

function spielstand({ moral, einsaetze = 10, bindung = 0, kasse = 100, angebot, abgelehnt, teile = MENSCHEN_TEILE }: Lage): GameState {
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", matchdayIds: MD },
    seasonState: {
      seasonId: "season-1",
      standings: {},
      finanzenJeSpieltag: { seasonId: "season-1", version: "v1" },
      klubBuch: { paare: { p1: { T1: { f: bindung, b: 0, s: 1, e: [] } } } },
      ...(angebot != null
        ? { auslandsAngebotListe: [{ id: "a", seasonId: "season-1", playerId: "p1", teamId: "T1", status: "offen", kaeuferId: "X", kaeuferName: "Kap Horn", gehaltDort: angebot }] }
        : {}),
      ...(abgelehnt ? { contractDissolutions: [{ seasonId: "season-1", teamId: "T1", playerId: "p1", decision: "declined" }] } : {}),
    },
    matchdayState: { matchdayId: "md-10" },
    // `appearances` zaehlt die ganze Laufbahn und darf keine Rolle spielen; die Saison steht im Verlauf.
    playerFormState: [{ playerId: "p1", lastSeasonId: "season-1", appearances: 200, verlauf: MD.map((m, i) => (i < einsaetze ? { m, f: 50, e: 1 } : { m, f: 50 })) }],
    playerMoraleState: [{ playerId: "p1", teamId: "T1", morale: moral, reasons: [] }],
    teams: [{ teamId: "T1", shortCode: "T1", name: "T1", cash: kasse }],
    teamIdentities: [],
    players: [{ id: "p1", name: "Spieler", traitsPositive: [], traitsNegative: [], subclasses: [], alignment: "NEUTRAL", marketValue: 30, salaryDemand: 10, disciplineRatings: {}, attributes: {} }],
    disciplines: [],
    rosters: [{ id: "r1", teamId: "T1", playerId: "p1", contractLength: 3, salary: 10, contractShape: "balanced", yearlySalarySchedule: [{ salary: 10 }, { salary: 10 }, { salary: 10 }] }],
    contracts: [], transferHistory: [], logs: [],
  } as unknown as GameState;
  // Erst stempeln (neues Spiel), dann die gespielten Spieltage: sonst zaehlt die laufende Saison als alt.
  const neu = stempleMenschenRegelNeuesSpiel(stempleAufloesungOhneMarktwertNeuesSpiel(stempleVertragAufloesenNeuesSpiel(roh)), teile);
  const matchdayResults = MD.map((matchdayId) => ({ seasonId: "season-1", matchdayId, status: "preview_applied" }));
  return { ...neu, seasonState: { ...neu.seasonState, matchdayResults } } as unknown as GameState;
}

// Die Anzeige gibt ihre Moral mit; hier der gespeicherte Wert, damit die Lage eindeutig ist.
const kosten = (gs: GameState) => aufloesungMitVerzicht(gs, gs.rosters[0]!, { moral: gs.playerMoraleState![0]!.morale })!;

afterEach(() => {
  delete process.env.OLY_MENSCHEN_AUS;
});

describe("Aufloesen mit Verzicht", () => {
  it("ist gebaut und nachruestbar, und kommt beim Saisonwechsel in ein laufendes Spiel", () => {
    expect(MENSCHEN_TEILE).toContain("verzicht");
    expect(MENSCHEN_NACHRUESTBAR).toContain("verzicht");
    const alt = spielstand({ moral: 30, teile: MENSCHEN_TEILE.filter((t) => t !== "verzicht") });
    const neueSaison = { ...alt, season: { ...alt.season, id: "season-2" }, seasonState: { ...alt.seasonState, seasonId: "season-2" } } as GameState;
    expect(ruesteMenschenTeileNach(neueSaison).neu).toContain("verzicht");
  });

  it("sauer oder zufrieden: kein Verzicht, 80 % bleiben", () => {
    const sauer = kosten(spielstand({ moral: 20 }));
    expect(sauer.verzicht).toMatchObject({ lage: "sauer", betrag: 0 });
    expect(sauer.abfindung).toBe(sauer.verzicht!.standard);
    expect(kosten(spielstand({ moral: 75, bindung: 50 })).verzicht).toMatchObject({ lage: "zufrieden", betrag: 0 });
  });

  it("mag den Klub und ist unzufrieden: er kommt entgegen", () => {
    for (const lage of [{ moral: 30, bindung: 50 }, { moral: 40, einsaetze: 1, bindung: 50 }]) {
      const k = kosten(spielstand(lage));
      expect(k.verzicht?.lage).toBe("mag_klub");
      expect(k.verzicht!.betrag).toBeGreaterThan(0);
      expect(k.abfindung + k.verzicht!.betrag).toBeCloseTo(k.verzicht!.standard, 2);
      expect(k.zahlJahre.reduce((a, x) => a + x, 0)).toBeCloseTo(k.abfindung, 2);
    }
  });

  it("will spielen und ein Klub wartet: hoechstens so viel, wie der ihm zahlt", () => {
    const ohneKlub = kosten(spielstand({ moral: 20, einsaetze: 0 }));
    expect(ohneKlub.verzicht?.betrag).toBe(0);
    const reich = kosten(spielstand({ moral: 20, einsaetze: 0, angebot: 20 }));
    expect(reich.verzicht?.lage).toBe("will_spielen");
    const arm = kosten(spielstand({ moral: 20, einsaetze: 0, angebot: 1 }));
    expect(arm.verzicht!.betrag).toBeGreaterThan(0);
    // 1 C je Saison beim neuen Klub, drei Spielzeiten offen.
    expect(arm.verzicht!.betrag).toBeLessThanOrEqual(3);
    expect(reich.verzicht!.betrag).toBeGreaterThan(arm.verzicht!.betrag);
  });

  it("nach einem abgelehnten Angebot gibt es in der Saison keinen Verzicht", () => {
    expect(verzichtFuer(spielstand({ moral: 30, bindung: 50, abgelehnt: true }), "T1", "p1")).toMatchObject({ lage: "abgelehnt", anteil: 0 });
  });

  it("ohne den Teil aendert sich nichts", () => {
    process.env.OLY_MENSCHEN_AUS = "verzicht";
    const k = kosten(spielstand({ moral: 30, bindung: 50 }));
    expect(k.verzicht).toBeUndefined();
    expect(k.zahlJahre).toEqual(k.jahre);
  });

  it("Angebot = Buchung: kein Erloes, die Kasse sinkt um genau den gezeigten Betrag", () => {
    const gs = spielstand({ moral: 30, bindung: 50 });
    const [angebot] = buildContractDissolutionOffers({ gameState: gs, teamId: "T1", seasonId: "season-1", saveId: "s", moraleByPlayerId: { p1: 30 } });
    expect(angebot!.payableBuyout).toBe(kosten(gs).abfindung);
    expect(angebot!.salePrice).toBe(0);
    const nach = acceptContractDissolution({ gameState: gs, offer: angebot!, seasonId: "season-1", saveId: "s", decidedAt: "2026-12-28T00:00:00.000Z" });
    expect(nach.teams[0]!.cash).toBeCloseTo(100 - angebot!.payableBuyout, 2);
    expect(nach.rosters).toHaveLength(0);

    const knapp = { ...gs, teams: [{ ...gs.teams[0]!, cash: 0 }] } as GameState;
    const [raten] = buildContractDissolutionOffers({ gameState: knapp, teamId: "T1", seasonId: "season-1", saveId: "s", moraleByPlayerId: { p1: 30 } });
    const inRaten = acceptContractDissolution({ gameState: knapp, offer: raten!, seasonId: "season-1", saveId: "s", decidedAt: "2026-12-28T00:00:00.000Z" });
    expect(inRaten.teams[0]!.cash).toBe(0);
    expect(inRaten.seasonState.abfindungsRaten![0]!.gesamt).toBeCloseTo(raten!.payableBuyout, 2);
  });

  it("wer nur sauer ist, macht kein Angebot; Ablehnen kostet den Anhaenger weniger", () => {
    const angebote = (moral: number, bindung: number) =>
      buildContractDissolutionOffers({ gameState: spielstand({ moral, bindung }), teamId: "T1", seasonId: "season-1", saveId: "s", moraleByPlayerId: { p1: moral } });
    expect(angebote(20, 0)).toHaveLength(0);
    const gs = spielstand({ moral: 30, bindung: 50 });
    const nein = declineContractDissolution({ gameState: gs, offer: angebote(30, 50)[0]!, seasonId: "season-1", saveId: "s", decidedAt: "2026-12-28T00:00:00.000Z" });
    expect(nein.playerMoraleState![0]!.morale).toBe(25);
  });

  it("zufrieden auf der Bank verzichtet nicht, und 'kaum' zaehlt erst ab der halben Saison", () => {
    for (const moral of [50, 75]) expect(kosten(spielstand({ moral, einsaetze: 0, angebot: 20 })).verzicht!.betrag).toBe(0);
    const frueh = spielstand({ moral: 20, einsaetze: 0, angebot: 20 });
    const vierSpieltage = { ...frueh, seasonState: { ...frueh.seasonState, matchdayResults: frueh.seasonState.matchdayResults!.slice(0, 4) } } as GameState;
    expect(kosten(vierSpieltage).verzicht!.betrag).toBe(0);
  });

  it("Ablehnen kostet 5 statt 20, wenn er den Klub mag, auch wenn ein anderer Klub wartet", () => {
    const gs = spielstand({ moral: 20, einsaetze: 0, bindung: 50, angebot: 20 });
    const [angebot] = buildContractDissolutionOffers({ gameState: gs, teamId: "T1", seasonId: "season-1", saveId: "s", moraleByPlayerId: { p1: 20 } });
    expect(angebot).toMatchObject({ ablehnAbzug: 5 });
  });

  it("im Browser gilt die Antwort des Servers, der Server rechnet selbst", () => {
    const voll = spielstand({ moral: 20, einsaetze: 0, angebot: 20 });
    const manuell = { ...voll, seasonState: { ...voll.seasonState, teamControlSettings: { T1: { controlMode: "manual", ownerId: "u" } } } } as unknown as GameState;
    const ausgeliefert = mitVerzichtStand({ ...manuell, seasonState: { ...manuell.seasonState, auslandsAngebotListe: [] } } as GameState, manuell, "u");
    expect(kosten(ausgeliefert).verzicht!.betrag).toBe(0); // Server: ohne Angebot kein Verzicht
    const buchung = aufloesungMitVerzicht(manuell, manuell.rosters[0]!)!;
    vi.stubGlobal("window", {});
    try {
      // Ohne mitgegebene Moral, wie Vorschau und Vormerkung: Browser und Buchung nennen denselben Betrag.
      expect(aufloesungMitVerzicht(ausgeliefert, ausgeliefert.rosters[0]!)!.abfindung).toBe(buchung.abfindung);
      expect(buchung.verzicht!.betrag).toBeGreaterThan(0);
      expect(buildContractDissolutionOffers({ gameState: ausgeliefert, teamId: "T1", seasonId: "season-1", saveId: "s", moraleByPlayerId: { p1: 20 } })).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
    expect("verzichtStand" in uebernehmeServerKassen(ausgeliefert, manuell, "u").seasonState).toBe(false);
  });
});
