/**
 * EXTRA-HANDGELD (22.12., Stempel `handgeldAufschlag`, Doku `docs/regeln/handgeld.md`): freiwillig mehr Handgeld zählt für die Zusage wie etwas mehr Gehalt,
 * mit abnehmender Wirkung; es ersetzt Gehalt und Wollen nicht.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { berechneHandgeld, handgeldHoverText } from "@/lib/contracts/handgeld";
import type { GameState } from "@/lib/data/olyDataTypes";
import { HANDGELD_AUFSCHLAG, aufschlagBetrag, handgeldBonusFuer } from "@/lib/market/handgeld-aufschlag";
import { handgeldAufschlagAktivFuer, handgeldAufschlagFuer, stempleHandgeldAufschlag, stempleHandgeldAufschlagNeuesSpiel } from "@/lib/resolve/handgeld-aufschlag";

const ENV = ["OLY_HANDGELD_AUFSCHLAG", "NEXT_PUBLIC_OLY_HANDGELD_AUFSCHLAG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(saison = 1, rest: Record<string, unknown> = {}) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`] },
    seasonState: { seasonId: id, matchdayResults: [], ...rest },
  } as unknown as GameState;
}

describe("handgeld-aufschlag: Wirkung", () => {
  it("abnehmend, gedeckelt, ohne Aufschlag nichts", () => {
    expect(handgeldBonusFuer(0, 10)).toBe(0);
    expect(handgeldBonusFuer(-3, 10)).toBe(0);
    expect(handgeldBonusFuer(3, 0)).toBe(0);
    const eins = handgeldBonusFuer(1, 10);
    const zwei = handgeldBonusFuer(2, 10);
    expect(eins).toBeGreaterThan(0);
    expect(zwei - eins).toBeLessThan(eins);
    expect(handgeldBonusFuer(1000, 10)).toBeLessThanOrEqual(HANDGELD_AUFSCHLAG.maxBonus);
    expect(aufschlagBetrag("x")).toBe(0);
    expect(aufschlagBetrag(2.345)).toBeCloseTo(2.35, 2);
  });

  it("kommt auf das Handgeld oben drauf, auch bei Spielern ohne eigenes Handgeld", () => {
    const star = berechneHandgeld({ perzentil: 0.99, jahresgehalt: 10, laufzeit: 2, aufschlag: 3 });
    const ohne = berechneHandgeld({ perzentil: 0.99, jahresgehalt: 10, laufzeit: 2 });
    expect(star.betrag).toBe(ohne.betrag + 3);
    expect(star.aufschlag).toBe(3);
    const klein = berechneHandgeld({ perzentil: 0.1, jahresgehalt: 10, laufzeit: 2, aufschlag: 3 });
    expect(klein.betrag).toBe(3);
    expect(handgeldHoverText(klein)).toContain("Extra-Handgeld von dir: 3,00 C");
  });
});

describe("handgeld-aufschlag: Stempel, nur neue Spiele, Rueckweg", () => {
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

  it("laufender Spielstand bleibt alt, neues Spiel bekommt die Regel (nur mit Handgeld-Regel)", () => {
    expect(handgeldAufschlagFuer(stempleHandgeldAufschlag(spielstand()))).toBe("alt");
    const neu = stempleHandgeldAufschlagNeuesSpiel(spielstand());
    expect(handgeldAufschlagFuer(neu)).toBe("neu");
    const regel = (format: "alt" | "neu") => ({ ...neu, seasonState: { ...neu.seasonState, handgeldRegel: { seasonId: "season-1", wechsel: [{ ab: null, format }] } } }) as GameState;
    expect(handgeldAufschlagAktivFuer(regel("alt"))).toBe(false);
    expect(handgeldAufschlagAktivFuer(regel("neu"))).toBe(true);
  });

  it("Rueckweg: OLY_HANDGELD_AUFSCHLAG=alt laesst neue Spiele alt", () => {
    process.env.OLY_HANDGELD_AUFSCHLAG = "alt";
    expect(handgeldAufschlagFuer(stempleHandgeldAufschlagNeuesSpiel(spielstand()))).toBe("alt");
  });
});
