import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { chronikKandidaten } from "@/lib/chronik/vereins-chronik";
import { fanBilanzAddiere } from "@/lib/arena/fan-modell";
import { wortbruchMoralPunkte } from "@/lib/ereignisse/buch";
import { zusageKurz } from "@/lib/ereignisse/zusage-ende";
import type { EreignisZusage } from "@/lib/ereignisse/typen";
import { wechselRat } from "@/lib/season/menschen/moral-verhalten";
import { WECHSEL_AUFSCHLAG, wechselAufschlag } from "@/lib/morale/moral-verhalten";
import { vorvertragAbgaenge } from "@/lib/foundation/saison-woche/postseason-modell";
import { leseMarktReiterWunsch, vergissMarktReiterWunsch, wuenscheMarktReiter } from "@/lib/foundation/markt-ansicht-wunsch";

describe("A6: der Brief nennt, was versprochen war", () => {
  it("Stand, Ziel und Frist", () => {
    expect(zusageKurz({ art: "einsaetze", stand: 4, einsaetze: 5, bisSpieltag: 9 } as EreignisZusage)).toBe("4 von 5 Einsätzen bis Spieltag 9");
    expect(zusageKurz({ art: "vertrag", bisSpieltag: 7 } as EreignisZusage)).toBe("Vertragsgespräch bis Spieltag 7");
  });
});

describe("W5: der Rat folgt dem Grund", () => {
  it("nennt je Grund etwas anderes", () => {
    expect(wechselRat("underpaid_vs_expectation")).toContain("Geld");
    expect(wechselRat("wortbruch")).toContain("Zusagen");
    expect(wechselRat("team_underperforming")).toContain("Ergebnisse");
    expect(wechselRat("irgendwas")).toContain("Ansprache");
  });
});

describe("W6: Wechselwunsch kostet beim Verlaengern", () => {
  const stand = (teile: string[] | null, wunsch = true) =>
    ({
      season: { id: "season-2" },
      seasonState: {
        seasonId: "season-2",
        ...(teile ? { menschenRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } } : {}),
        wechselWuensche: wunsch ? [{ playerId: "p1", teamId: "A", seit: 3 }] : [],
      },
    }) as unknown as GameState;

  it("nur mit beiden Teilen und offenem Wunsch", () => {
    expect(wechselAufschlag(stand(["moral-verhalten", "wechsel-am-tisch"]), "p1", "A")).toBe(WECHSEL_AUFSCHLAG);
    expect(wechselAufschlag(stand(["moral-verhalten"]), "p1", "A")).toBe(0);
    expect(wechselAufschlag(stand(["moral-verhalten", "wechsel-am-tisch"], false), "p1", "A")).toBe(0);
    expect(wechselAufschlag(stand(null), "p1", "A")).toBe(0);
  });

  it("faellt weg, sobald die Moral wieder ueber der Grenze steht", () => {
    const mitMoral = (morale: number) =>
      ({ ...stand(["moral-verhalten", "wechsel-am-tisch"]), players: [{ id: "p1", traitsPositive: [], traitsNegative: [] }], playerMoraleState: [{ playerId: "p1", teamId: "A", morale }] }) as unknown as GameState;
    expect(wechselAufschlag(mitMoral(30), "p1", "A")).toBe(WECHSEL_AUFSCHLAG);
    expect(wechselAufschlag(mitMoral(60), "p1", "A")).toBe(0);
  });
});

describe("A7: Wortbruch als eigener Moralgrund", () => {
  it("zaehlt den Bruch verblassend, Gehaltenes nicht", () => {
    const stand = (status: string) =>
      ({
        season: { id: "season-2", matchdayIds: ["md-1", "md-2", "md-3"] },
        matchdayState: { matchdayId: "md-2" },
        seasonState: {
          seasonId: "season-2",
          ereignisBuch: { seasonId: "season-2", eintraege: [{ id: "e1", seasonId: "season-2", teamId: "A", zusage: { spielerId: "p1", status, gebrochen: -10, geschlossenSpieltag: 2 } }] },
        },
      }) as unknown as GameState;
    expect(wortbruchMoralPunkte(stand("gebrochen"), "p1")).toBeLessThan(0);
    expect(wortbruchMoralPunkte(stand("gehalten"), "p1")).toBe(0);
  });
});

describe("W9: Zugaenge in der Chronik", () => {
  it("Kauf ja, Startdraft und Auffuellen nein", () => {
    const kauf = (playerId: string, mehr: Record<string, unknown> = {}) => ({ id: playerId, playerId, seasonId: "season-2", transferType: "buy", fromTeamId: "B", toTeamId: "A", marketValue: 8, ...mehr });
    const gs = {
      season: { id: "season-2" },
      teams: [{ teamId: "A" }, { teamId: "B" }],
      teamIdentities: [],
      rosters: ["p1", "p2", "p3"].map((playerId) => ({ teamId: "A", playerId })),
      transferHistory: [kauf("p1"), kauf("p2", { source: "ai_roster_fill" }), kauf("p3", { phase: "season_draft" }), kauf("weg")],
      seasonState: { seasonId: "season-2" },
    } as unknown as GameState;
    const zugaenge = chronikKandidaten(gs, { saveId: "s", matchdayId: "md-1", gewertet: 1, naechster: 2 }).filter((k) => k.eintrag.art === "zugang");
    expect(zugaenge.map((k) => k.eintrag.ids[0])).toEqual(["p1"]);
  });
});

describe("W12: Vorvertrags-Abgang bei den Abschieden", () => {
  it("nennt Spieler und neuen Klub", () => {
    const gs = {
      season: { id: "season-2" },
      teams: [{ teamId: "B", name: "Blau" }],
      players: [{ id: "p1", name: "Wim" }],
      seasonState: {},
      transferHistory: [
        { playerId: "p1", seasonId: "season-2", source: "vorvertrag", transferType: "contract_exit", fromTeamId: "A", toTeamId: "B" },
        { playerId: "p2", seasonId: "season-1", source: "vorvertrag", transferType: "contract_exit", fromTeamId: "A", toTeamId: "B" },
      ],
    } as unknown as GameState;
    expect(vorvertragAbgaenge(gs, "A")).toEqual([{ playerId: "p1", name: "Wim", klub: "Blau" }]);
  });
});

describe("W13 und A8", () => {
  it("Fan-Etikett folgt der Summe", () => {
    const summe = fanBilanzAddiere([{ id: "erwartung", label: "Ergebnisse unter Erwartung", delta: -10 }], [{ id: "erwartung", label: "Ergebnisse über Erwartung", delta: 173 }]);
    expect(summe).toEqual([{ id: "erwartung", label: "Ergebnisse über Erwartung", delta: 163 }]);
  });

  it("der Wunsch nach dem Verkaufsreiter haelt bis zum Vergessen", () => {
    wuenscheMarktReiter("verkauf");
    expect(leseMarktReiterWunsch()).toBe("verkauf");
    vergissMarktReiterWunsch();
    expect(leseMarktReiterWunsch()).toBeNull();
  });
});
