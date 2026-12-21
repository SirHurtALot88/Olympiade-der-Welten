import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  ENTWICKLUNGS_REGEL_VORGABE,
  entwicklungNeuFuer,
  entwicklungsRegelFuer,
  entwicklungsRegelFuerSpielmodus,
  entwicklungsRegelSchalter,
  entwicklungVerteilungFuer,
  saisonOhneGebuchteEntwicklung,
  stempleEntwicklungsRegelBeimAnlegen,
  stempleEntwicklungsRegelNachLaden,
} from "@/lib/resolve/entwicklung-regel";
import {
  ENTWICKLUNGS_PARAMETER_NEU2,
  ENTWICKLUNGS_PARAMETER_NEU3,
  ENTWICKLUNGS_PARAMETER_STANDARD,
  ENTWICKLUNGS_TEMPO_NEU3,
  entwicklungsParameterFuer,
} from "@/lib/training/entwicklung-neu";

/**
 * ENTWICKLUNG NEU3 (Chris, 07.12.): kleineres Tempo, Liga-Mittel der Eignung je Saison -1..+1 (Ranking gegen alle Spieler bleibt).
 * Vorgabe fuer neue Saisons; eine noch ungespielte Saison wird beim Laden umgestempelt, eine gebuchte nie.
 */
const gemerkt = { e: process.env.OLY_ENTWICKLUNG, t: process.env.OLY_TRAINING_JE_SPIELTAG };
afterEach(() => {
  if (gemerkt.e === undefined) delete process.env.OLY_ENTWICKLUNG;
  else process.env.OLY_ENTWICKLUNG = gemerkt.e;
  if (gemerkt.t === undefined) delete process.env.OLY_TRAINING_JE_SPIELTAG;
  else process.env.OLY_TRAINING_JE_SPIELTAG = gemerkt.t;
});

const stand = (regel: string) => ({ seasonState: { seasonId: "s1", entwicklungsRegel: { seasonId: "s1", regel } } }) as never;

/** Ein Battle-Spielstand am Anfang der Saison: erster Spieltag ungewertet, kein Trainingsverlauf. */
function ungespielt(regel: "neu2" | "neu3" | "neu" | "alt"): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["matchday-1", "matchday-2"] },
    seasonState: { seasonId: "season-1", entwicklungsRegel: { seasonId: "season-1", regel } },
    matchdayState: { matchdayId: "matchday-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    players: [{ id: "p1", seasonTrainingAccumulator: null }, { id: "p2" }],
    playerProgressionEvents: [],
  } as unknown as GameState;
}

describe("Entwicklung neu3: Vorgabe und Parameter", () => {
  it("die Vorgabe ist seit 13.12. neu4; neu3 und neu2 sind Rueckwege, neu und alt bleiben", () => {
    delete process.env.OLY_ENTWICKLUNG;
    delete process.env.OLY_TRAINING_JE_SPIELTAG;
    expect(ENTWICKLUNGS_REGEL_VORGABE).toBe("neu7");
    expect(entwicklungsRegelSchalter()).toBe("neu7");
    for (const [wert, erwartet] of [["neu5", "neu5"], ["neu4", "neu4"], ["an", "neu7"], ["neu7", "neu7"], ["neu6", "neu6"], ["neu3", "neu3"], ["neu2", "neu2"], ["neu", "neu"], ["alt", "alt"], ["aus", "alt"]] as const) {
      process.env.OLY_ENTWICKLUNG = wert;
      expect(entwicklungsRegelSchalter()).toBe(erwartet);
    }
  });

  it("neues Spiel bekommt neu4 ab Saison 1, der Saisonwechsel ebenso (mit OLY_ENTWICKLUNG=neu3 die Fassung vom 07.12.)", () => {
    delete process.env.OLY_ENTWICKLUNG;
    const neu = { scenarioMeta: { gameMode: "battle" }, season: { id: "season-1" }, seasonState: { seasonId: "season-1" } } as unknown as GameState;
    // 21.12.: ein neues Spiel bekommt "neu8" (nur neue Spiele), ein laufendes Spiel ohne "neu8" bleibt beim Saisonwechsel auf "neu7"
    expect(stempleEntwicklungsRegelBeimAnlegen(neu).seasonState.entwicklungsRegel).toEqual({ seasonId: "season-1", regel: "neu8" });
    expect(entwicklungsRegelFuerSpielmodus(neu, "season-2")).toEqual({ seasonId: "season-2", regel: "neu7" });
    process.env.OLY_ENTWICKLUNG = "neu3";
    expect(entwicklungsRegelFuerSpielmodus(neu, "season-2")).toEqual({ seasonId: "season-2", regel: "neu3" });
  });

  it("neu3 rechnet wie neu2 (je Spieltag, Guete, Verteilung), Training und Abbau mit dem kleineren Tempo, Leistung wie neu2", () => {
    expect(entwicklungNeuFuer(stand("neu3"))).toBe(true);
    expect(entwicklungVerteilungFuer(stand("neu3"))).toBe(true);
    const p3 = entwicklungsParameterFuer(stand("neu3"));
    expect(p3.trainingsSkala).toBeCloseTo(ENTWICKLUNGS_PARAMETER_STANDARD.trainingsSkala * ENTWICKLUNGS_TEMPO_NEU3 * 1.25);
    expect(p3.abbauSkala).toBeCloseTo(ENTWICKLUNGS_TEMPO_NEU3);
    expect(p3.trainingsSkala).toBeLessThan(ENTWICKLUNGS_PARAMETER_NEU2.trainingsSkala);
    expect(entwicklungsParameterFuer(stand("neu2")).trainingsSkala).toBeCloseTo(ENTWICKLUNGS_PARAMETER_NEU2.trainingsSkala);
    expect(ENTWICKLUNGS_PARAMETER_NEU3.schwungStaerke).toBe(ENTWICKLUNGS_PARAMETER_NEU2.schwungStaerke);
    expect(p3.leistungsSkala).toBeCloseTo(ENTWICKLUNGS_PARAMETER_NEU2.leistungsSkala);
    expect(p3.schwungSumme).toBeCloseTo(ENTWICKLUNGS_PARAMETER_NEU2.schwungSumme);
  });
});

describe("Entwicklung neu3: Lade-Migration einer noch ungespielten Saison", () => {
  it("neu2 ohne gebuchte Entwicklung wird beim Laden neu3 (ab dem naechsten gespielten Spieltag), idempotent", () => {
    const gs = ungespielt("neu2");
    expect(saisonOhneGebuchteEntwicklung(gs, "season-1")).toBe(true);
    const geladen = stempleEntwicklungsRegelNachLaden(gs, "neu3");
    expect(entwicklungsRegelFuer(geladen)).toBe("neu3");
    expect(stempleEntwicklungsRegelNachLaden(geladen, "neu3")).toBe(geladen);
  });

  it("Rueckweg OLY_ENTWICKLUNG=neu2: eine ungespielte neu3-Saison wird wieder neu2", () => {
    process.env.OLY_ENTWICKLUNG = "neu2";
    expect(entwicklungsRegelFuer(stempleEntwicklungsRegelNachLaden(ungespielt("neu3")))).toBe("neu2");
  });

  it("ein BERUEHRTER Spieltag wird nie umgeschrieben: Trainingsverlauf des Tages, gewerteter Spieltag, teilgewerteter Spieltag, Progressions-Ereignis", () => {
    const basis = ungespielt("neu2");
    const mitVerlauf = {
      ...basis,
      players: [{ id: "p1", seasonTrainingAccumulator: { seasonId: "season-1", matchdaysCounted: 0, verlauf: [{ m: "matchday-1", s: "t", o: true }] } }],
    } as unknown as GameState;
    const gewertet = { ...basis, matchdayState: { ...basis.matchdayState, status: "resolved" } } as GameState;
    const teilGewertet = { ...basis, matchdayState: { ...basis.matchdayState, resolvedFixtureIds: ["f1"] } } as GameState;
    const mitEreignis = { ...basis, playerProgressionEvents: [{ seasonId: "season-1" }] } as unknown as GameState;
    for (const gs of [mitVerlauf, gewertet, teilGewertet, mitEreignis]) {
      expect(saisonOhneGebuchteEntwicklung(gs, "season-1")).toBe(false);
      expect(stempleEntwicklungsRegelNachLaden(gs, "neu3")).toBe(gs);
    }
  });

  it("ein spaeterer, noch unberuehrter Spieltag darf umgestempelt werden (13.12.: Live-Stand lief auf neu2); gebuchte Spieltage bleiben", () => {
    const basis = ungespielt("neu2");
    const spaeter = {
      ...basis,
      matchdayState: { ...basis.matchdayState, matchdayId: "matchday-2" },
      players: [{ id: "p1", seasonTrainingAccumulator: { seasonId: "season-1", matchdaysCounted: 1, verlauf: [{ m: "matchday-1", s: "t" }] } }],
    } as unknown as GameState;
    expect(saisonOhneGebuchteEntwicklung(spaeter, "season-1")).toBe(false);
    expect(entwicklungsRegelFuer(stempleEntwicklungsRegelNachLaden(spaeter, "neu3"))).toBe("neu3");
  });

  it("ein Verlauf einer FRUEHEREN Saison zaehlt nicht als gebucht", () => {
    const gs = {
      ...ungespielt("neu2"),
      players: [{ id: "p1", seasonTrainingAccumulator: { seasonId: "season-0", matchdaysCounted: 20, verlauf: [{ m: "x", s: "t" }] } }],
    } as unknown as GameState;
    expect(entwicklungsRegelFuer(stempleEntwicklungsRegelNachLaden(gs, "neu3"))).toBe("neu3");
  });

  it("nur zwischen neu2 und neu3: alt und neu bleiben, Teilstaende ohne Spieler bleiben, Manager bleibt ohne Stempel", () => {
    for (const regel of ["alt", "neu"] as const) {
      const gs = ungespielt(regel);
      expect(stempleEntwicklungsRegelNachLaden(gs, "neu3")).toBe(gs);
    }
    const ohneSpieler = { ...ungespielt("neu2"), players: undefined } as unknown as GameState;
    expect(stempleEntwicklungsRegelNachLaden(ohneSpieler, "neu3")).toBe(ohneSpieler);
    expect(stempleEntwicklungsRegelNachLaden(ungespielt("neu3"), "alt")).toEqual(ungespielt("neu3"));
    const manager = { ...ungespielt("neu2"), scenarioMeta: { gameMode: "manager" } } as unknown as GameState;
    expect(stempleEntwicklungsRegelNachLaden(manager, "neu3")).toBe(manager);
  });

  it("ohne Stempel der laufenden Saison bleibt es wie bisher bei alt", () => {
    const gs = { ...ungespielt("neu2"), seasonState: { seasonId: "season-1" } } as unknown as GameState;
    expect(entwicklungsRegelFuer(stempleEntwicklungsRegelNachLaden(gs, "neu3"))).toBe("alt");
  });
});
