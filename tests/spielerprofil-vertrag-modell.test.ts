import { describe, expect, it } from "vitest";

import { aufloesungsReihe, baueFahrplan, verkaufswertAm, vertragsZeit } from "@/lib/foundation/spielerprofil-vertrag-modell";
import { aufloesungsKostenFuer } from "@/lib/market/abgabe-aufloesung";
import { stempleVertragAufloesenNeuesSpiel } from "@/lib/resolve/vertrag-aufloesen";
import { pronomen } from "@/lib/text/pronomen";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);

/** Saison 1, 4 gewertete Spieltage, 3 davon gebucht: derselbe Versatz wie im echten Spielstand zwischen Wertung und Gehaltsrate. */
function spielstand() {
  const eintrag = { id: "r1", teamId: "T1", playerId: "p1", contractLength: 1, salary: 6, contractShape: "balanced", yearlySalarySchedule: [{ yearIndex: 1, salary: 6 }] };
  const gameState = stempleVertragAufloesenNeuesSpiel({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", matchdayIds: MD },
    seasonState: {
      seasonId: "season-1",
      finanzenJeSpieltag: { seasonId: "season-1", version: "v1" },
      standings: {},
      matchdayResults: MD.slice(0, 4).map((matchdayId) => ({ id: matchdayId, seasonId: "season-1", matchdayId, status: "preview_applied" })),
      spieltagFinanzen: MD.slice(0, 3).map((matchdayId, i) => ({
        id: `z-${i}`, seasonId: "season-1", matchdayId, matchdayIndex: i + 1, matchdayCount: 20, teamId: "T1",
        gehalt: 0.3, sponsorBasis: 0, gebaeudeEinnahme: 0, gebaeudeUnterhalt: 0, rangAbschlag: 0, rang: null, cashDelta: 0,
        rest: { gehalt: 0, sponsorBasis: 0, gebaeudeEinnahme: 0, gebaeudeUnterhalt: 0 }, createdAt: "",
      })),
    },
    matchdayState: { matchdayId: "md-4", status: "planning" },
    teams: [{ teamId: "T1", shortCode: "T1", name: "T1", cash: 0 }],
    teamIdentities: [], players: [{ id: "p1", name: "P" }], disciplines: [], rosters: [eintrag], contracts: [], transferHistory: [], logs: [],
  } as never);
  return { gameState: gameState as never, eintrag: eintrag as never };
}

const eingabe = (eigen: boolean) => {
  const { gameState, eintrag } = spielstand();
  return {
    gameState,
    entry: eintrag,
    playerName: "P",
    klubName: "Klub",
    eigen,
    darfHandeln: eigen,
    abloese: { richtpreis: 20, marktwert: 22, faktoren: { vertrag: 0.9 }, restSaisons: 0.85, abloesefrei: false, hover: "" } as never,
    forderung: eigen ? 6.1 : null,
    pronomen: pronomen("f"),
  };
};

describe("Reiter Vertrag: Rechnung", () => {
  it("Abfindung heute im Fahrplan ist die Zahl des Verkaufsfensters und sinkt je Spieltag", () => {
    const { gameState, eintrag } = spielstand();
    const zeit = vertragsZeit(gameState, eintrag);
    const reihe = aufloesungsReihe(gameState, eintrag, zeit)!;
    expect(reihe.am(zeit.heute!)).toBe(aufloesungsKostenFuer(gameState, eintrag)!.abfindung);
    expect(reihe.am(zeit.heute! + 1)).toBeLessThan(reihe.am(zeit.heute!));
    expect(zeit.bezahlt).toBe(3);
  });

  it("Verkaufswert: heute der Richtpreis, mit kuerzerer Restlaufzeit nie mehr", () => {
    const { gameState } = spielstand();
    const jetzt = verkaufswertAm(gameState, 20, 0.85, 1, 20, 4)!;
    expect(jetzt).toBeCloseTo(20, 5);
    expect(verkaufswertAm(gameState, 20, 0.85, 1, 20, 12)!).toBeLessThan(jetzt);
  });

  it("eigene Spielerin: Zeilen fuer Verlaengern und Aufloesen", () => {
    const plan = baueFahrplan(eingabe(true));
    expect(plan.bahnen.map((b) => b.name)).toEqual(expect.arrayContaining(["Vertrag und Gehalt", "Verlängern", "Verkaufen gegen Ablöse", "Verkauf bringt", "Auflösen kostet"]));
  });

  it("gespielt, aber noch nicht abgerechnet: eigenes Stueck im Fahrplan, gezahlt nur das Gebuchte", () => {
    const vertrag = baueFahrplan(eingabe(true)).bahnen[0]!.segmente;
    expect(vertrag.slice(0, 3).map((s) => [s.von, s.bis, s.art])).toEqual([["1", "3", "gezahlt"], ["4", "4", "offen"], ["5", "20", "offen"]]);
    expect(vertrag[1]!.tip?.hinweis).toBe("Spieltag 4 ist gespielt, aber noch nicht abgerechnet.");
    expect(vertrag[2]!.text).toContain("4,8 C offen");
  });

  it("Zeile zum fremden Vertrag folgt dem Geschlecht", () => {
    const name = (g: string | null) => baueFahrplan({ ...eingabe(false), pronomen: pronomen(g) }).bahnen[0]!.name;
    expect([name("m"), name("f"), name(null)]).toEqual(["Sein Vertrag", "Ihr Vertrag", "Vertrag"]);
  });

  it("fremder Spieler: kein Gehalt, keine Abfindung, keine Forderung im Fahrplan (Scouting-Nebel)", () => {
    const plan = baueFahrplan(eingabe(false));
    const namen = plan.bahnen.map((b) => b.name);
    expect(namen).not.toContain("Auflösen kostet");
    expect(namen).not.toContain("Verlängern");
    const text = JSON.stringify(plan);
    expect(text).not.toContain("6,0 C");
    expect(text).not.toContain("6,1");
    expect(text).toContain("Gehalt verdeckt");
  });

  it("fremd im Scouting-Nebel: die Abloese steht nur als Spanne im Fahrplan, auch im Hover", () => {
    const nebel = { richtpreis: 20, marktwert: 22, faktoren: { vertrag: 0.9 }, restSaisons: 0.85, abloesefrei: false, hover: "", spanne: { von: 16, bis: 24 } } as never;
    const zellen = baueFahrplan({ ...eingabe(false), abloese: nebel }).bahnen.find((b) => b.name === "Ablöse etwa")!.segmente;
    expect(zellen.length).toBeGreaterThan(0);
    for (const z of zellen.filter((s) => s.text !== "0")) {
      expect(z.text).toMatch(/^\d+–\d+$/);
      const hover = z.tip!.zeilen!.map((zeile) => String(zeile[1])).find((t) => t.endsWith(" C"))!;
      expect(hover).toMatch(/^\d+–\d+ C$/);
    }
  });
});
