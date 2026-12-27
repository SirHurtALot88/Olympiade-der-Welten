import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { stempleFinanzenJeSpieltagBeimAnlegen, summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { computeLoanTerms } from "@/lib/finance/kredit-konditionen-rein";
import { computeTeamLoanRate } from "@/lib/finance/loan-service";
import { leitzinsZiel, naechsterLeitzins, zinsJeSpieltag, zinsSaetze, ZINSEN } from "@/lib/finance/zinsen";
import { zinsSaetzeFuer } from "@/lib/finance/zinsen-stand";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";
import { stempleZinsenNeuesSpiel } from "@/lib/resolve/zinsen";
import { geldNebenkostenDerSaison } from "@/lib/sponsors/geld-plan-nebenkosten";

const START = zinsSaetze(ZINSEN.leitzinsStart);

function kassen(gs: GameState): GameState {
  const [a, b] = [gs.teams[0]!.teamId, gs.teams[1]!.teamId];
  return { ...gs, teams: gs.teams.map((t) => (t.teamId === a ? { ...t, cash: -10 } : t.teamId === b ? { ...t, cash: 120 } : t)) };
}

function stand(mitZinsen: boolean): GameState {
  const gs = stempleFinanzenJeSpieltagBeimAnlegen(createFreshSeasonOneGameState());
  return kassen(mitZinsen ? stempleZinsenNeuesSpiel(gs) : gs);
}

const zeileVon = (gs: GameState, teamId: string) => (gs.seasonState.spieltagFinanzen ?? []).find((z) => z.teamId === teamId)!;

describe("Zinsen: Buchung je Spieltag", () => {
  it("Minus zahlt, grosse Kasse bekommt, genau einmal, mit Zeile im Kontoauszug", () => {
    const gs = stand(true);
    const [minus, reich] = [gs.teams[0]!.teamId, gs.teams[1]!.teamId];
    const n = gs.season.matchdayIds.length;
    const md = gs.season.matchdayIds[0]!;
    const nach = bucheSpieltagFinanzen(gs, md);
    expect(zeileVon(nach, minus).zinsen).toBeCloseTo(Math.round(zinsJeSpieltag(-10, n, START) * 10) / 10, 10);
    expect(zeileVon(nach, reich).zinsen).toBeCloseTo(Math.round(zinsJeSpieltag(120, n, START) * 10) / 10, 10);
    expect(bucheSpieltagFinanzen(nach, md)).toBe(nach);
    const ohne = bucheSpieltagFinanzen(stand(false), md);
    expect(nach.teams[0]!.cash - ohne.teams[0]!.cash).toBeCloseTo(zeileVon(nach, minus).zinsen!, 6);
    const arten = (teamId: string) => buildKontoauszuege(nach, nach.season.id).get(teamId)!.zeilen.map((z) => z.art);
    expect(arten(minus)).toContain("strafzins_spieltag");
    expect(arten(reich)).toContain("guthabenzins_spieltag");
    expect(geldNebenkostenDerSaison(nach, nach.season.id)).toBeGreaterThan(geldNebenkostenDerSaison(ohne, ohne.season.id));
  });

  it("ohne Stempel keine Zinsen", () => {
    const gs = stand(false);
    const nach = bucheSpieltagFinanzen(gs, gs.season.matchdayIds[0]!);
    expect(nach.seasonState.spieltagFinanzen!.some((z) => z.zinsen != null)).toBe(false);
  });

  it("Vorschau der Finanzseite: gebuchte Zinsen zaehlen nicht doppelt, erwartete stehen als Posten da", () => {
    const gs = bucheSpieltagFinanzen(stand(true), stand(true).season.matchdayIds[0]!);
    const teamId = gs.teams[0]!.teamId;
    const m = buildFinanzSeiteModell(gs, teamId, buildFinancesViewModel(gs, teamId));
    const ende = m.verlauf[m.verlauf.length - 1]!;
    const posten = ende.prognosePosten?.find((p) => p.key === "zinsen");
    expect(summeSpieltagBuchungen(gs, teamId).zinsen).toBeLessThan(0);
    expect(posten?.betrag).toBeLessThan(0);
    expect(m.prognoseEnde).toBeCloseTo(m.kasse + (ende.bewegung ?? 0), 6);
  });
});

describe("Zinsen: Saetze am Leitzins", () => {
  it("Start 20 %: Dispo 40 %, Guthaben 3,5 %; Raender 10/20/1 % und 30/60/6 %", () => {
    expect(START).toEqual({ leitzins: 0.2, dispo: 0.4, guthaben: 0.035 });
    expect(zinsSaetze(0.1)).toEqual({ leitzins: 0.1, dispo: 0.2, guthaben: 0.01 });
    expect(zinsSaetze(0.3)).toEqual({ leitzins: 0.3, dispo: 0.6, guthaben: 0.06 });
  });

  it("Leitzins folgt dem Wirtschaftsfaktor und geht nur den halben Weg", () => {
    expect(leitzinsZiel(1)).toBe(0.2);
    expect(leitzinsZiel(0.7)).toBe(0.1);
    expect(leitzinsZiel(1.3)).toBe(0.3);
    expect(leitzinsZiel(2)).toBe(0.3);
    expect(naechsterLeitzins(0.2, 1.3)).toBeCloseTo(0.25, 10);
    expect(naechsterLeitzins(0.25, 1.3)).toBeCloseTo(0.275, 10);
    expect(naechsterLeitzins(0.2, 1)).toBe(0.2);
  });

  it("innerhalb der Saison fest, in der naechsten Saison aus Stand und Faktor", () => {
    const gs = bucheSpieltagFinanzen(stand(true), stand(true).season.matchdayIds[0]!);
    expect(gs.seasonState.leitzins?.satz).toBe(0.2);
    const boom: GameState = { ...gs, seasonState: { ...gs.seasonState, leitzins: { seasonId: gs.season.id, satz: 0.2, faktor: 1.3 } } };
    expect(zinsSaetzeFuer(boom)?.leitzins).toBe(0.2);
    const naechste: GameState = { ...boom, season: { ...boom.season, id: "season-2" }, seasonState: { ...boom.seasonState, seasonId: "season-2", zinsen: { ...boom.seasonState.zinsen!, seasonId: "season-2" } as never } };
    expect(zinsSaetzeFuer(naechste)?.leitzins).toBeCloseTo(0.25, 10);
    expect(zinsSaetzeFuer(stand(false))).toBeNull();
  });

  it("Minus kostet, Guthaben bringt nur auf den Teil ueber dem Freibetrag", () => {
    expect(zinsJeSpieltag(-10, 20, START)).toBeCloseTo(-0.2, 10);
    expect(zinsJeSpieltag(20, 20, START)).toBe(0);
    expect(zinsJeSpieltag(120, 20, START)).toBeCloseTo(0.175, 10);
    expect(zinsJeSpieltag(-10, 0, START)).toBe(0);
    expect(zinsJeSpieltag(Number.NaN, 20, START)).toBe(0);
  });
});

describe("Zinsen: Kredite am Leitzins", () => {
  it("Bank rechnet um den Leitzins (10 bis 30 %), ohne Leitzins wie vorher", () => {
    const bei = (leitzins: number | null, finances: number) => computeLoanTerms({ principal: 10, termSeasons: 1, finances, leitzins }).interestRatePerSeason;
    expect(bei(0.2, 5.5)).toBeCloseTo(0.2, 10);
    expect(bei(0.2, 1)).toBeGreaterThan(bei(0.2, 10));
    expect(bei(0.3, 1)).toBe(0.3);
    expect(bei(0.1, 10)).toBe(0.1);
    expect(bei(null, 5)).toBeCloseTo(0.16, 10);
  });

  it("Nachlass hoechstens 25 % vom Banksatz, fuer Verbuendete bis 50 %, aber nur wenn die Lage es hergibt", () => {
    const satz = (relationshipValue: number, luft?: number) => computeTeamLoanRate({ bankRate: 0.2, relationshipValue, lenderFinances: 10, rabatt: 0.01, guthabenzins: 0.035, termSeasons: 1, luft });
    expect(satz(4)).toBeCloseTo(0.15, 10);
    expect(satz(5)).toBeCloseTo(0.1, 10);
    expect(satz(5, 0)).toBeCloseTo(0.15, 10);
    expect(satz(5, 0.5)).toBeLessThan(satz(5, 0));
    expect(satz(5, 0.5)).toBeGreaterThan(satz(5));
  });

  it("Leihen und Parken bringt nie Gewinn, auch bei vollem Buendnis-Rabatt und danach steigendem Guthabenzins", () => {
    for (let start = 0.1; start <= 0.3001; start += 0.025) {
      for (let termSeasons = 1; termSeasons <= 5; termSeasons += 1) {
        const bankRate = computeLoanTerms({ principal: 10, termSeasons, finances: 10, leitzins: start }).interestRatePerSeason;
        const klub = computeTeamLoanRate({ bankRate, relationshipValue: 5, lenderFinances: 10, rabatt: 0.01, guthabenzins: zinsSaetze(start).guthaben, termSeasons });
        // Schlimmster Fall: dauerhafter Boom, der Leitzins steigt jede Saison den halben Weg nach oben (eine Saison Ueberhang mitgerechnet).
        let leitzins = start;
        for (let saison = 0; saison <= termSeasons; saison += 1) {
          expect(klub).toBeGreaterThan(zinsSaetze(leitzins).guthaben);
          expect(bankRate).toBeGreaterThan(zinsSaetze(leitzins).guthaben);
          leitzins = naechsterLeitzins(leitzins, 1.3);
        }
      }
    }
  });
});
