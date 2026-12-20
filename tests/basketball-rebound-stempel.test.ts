import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { basketballReboundAktivFuer, basketballReboundFuer, basketballReboundSchalter, basketballReboundUmschlag, stempleBasketballRebound } from "@/lib/resolve/basketball-rebound";

const ENV = ["OLY_BASKETBALL_REBOUND", "NEXT_PUBLIC_OLY_BASKETBALL_REBOUND"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("basketball-rebound: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(basketballReboundSchalter()).toBe("neu");
    process.env.OLY_BASKETBALL_REBOUND = "alt";
    expect(basketballReboundSchalter()).toBe("alt");
    process.env.OLY_BASKETBALL_REBOUND = "irgendwas";
    expect(basketballReboundSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleBasketballRebound(spielstand());
    expect(gs.seasonState.basketballRebound).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleBasketballRebound(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt (neu erst ab dem Saisonwechsel)", () => {
    const gs = stempleBasketballRebound(spielstand(["md-1"]));
    expect(basketballReboundFuer(gs, "md-1")).toBe("alt");
    expect(basketballReboundFuer(gs, "md-2")).toBe("alt");
  });

  it("Umschlag: nur die neue Regel reist mit, der Rueckweg laesst das Feld weg", () => {
    const neu = stempleBasketballRebound(spielstand());
    expect(basketballReboundUmschlag(neu, "md-1")).toEqual({ basketballRebound: "kraft" });
    const alt = stempleBasketballRebound(spielstand(["md-1"]));
    expect(basketballReboundUmschlag(alt, "md-2")).toEqual({});
  });

  it("Notbremse aus-sofort: jeder Rechenweg alt, auch fuer gestempelte Spiele", () => {
    const gs = stempleBasketballRebound(spielstand());
    expect(basketballReboundAktivFuer(gs, "md-1")).toBe(true);
    process.env.OLY_BASKETBALL_REBOUND = "aus-sofort";
    expect(basketballReboundAktivFuer(gs, "md-1")).toBe(false);
    expect(basketballReboundUmschlag(gs, "md-1")).toEqual({});
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleBasketballRebound(spielstand());
    process.env.OLY_BASKETBALL_REBOUND = "alt";
    const mitRueckweg = stempleBasketballRebound({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(basketballReboundFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(basketballReboundFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Stempel \"gilt nicht\" (alt), nie der Schalter", () => {
    const gs = stempleBasketballRebound({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(basketballReboundFuer(gs, "md-1")).toBe("alt");
    expect(basketballReboundUmschlag(gs, "md-1")).toEqual({});
  });

  it("Kader-Umschlag: Basketball traegt basketballRebound=kraft nur unter neu, andere Disziplinen nie", () => {
    const neu = stempleBasketballRebound(spielstand());
    expect(arenaFormatByDisciplineId(neu as never, "md-1", "basketball")).toMatchObject({ basketballRebound: "kraft" });
    expect(arenaFormatByDisciplineId(neu as never, "md-1", "hockey")).not.toHaveProperty("basketballRebound");
    const alt = stempleBasketballRebound(spielstand(["md-1"]));
    expect(arenaFormatByDisciplineId(alt as never, "md-2", "basketball")).not.toHaveProperty("basketballRebound");
  });

  it("Motor: der Mischwert haengt hinter bbKraft, Zweitchance bleibt ohne Regel unveraendert", () => {
    const motor = readFileSync("public/mockups/battle-mode.engine.js", "utf8");
    expect(motor).toContain("function bbRebWert(u){");
    expect(motor).toContain("if(!bbKraft)return u.ZWEITCHANCE;");
    expect(motor).toContain("formatByDisciplineId.basketballRebound");
    expect(motor).toContain("losGewicht(bbRebWert(k),");
  });
});
