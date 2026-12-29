import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { duellPaarungFuer, duellPaarungSchalter, stempleDuellPaarung, stempleDuellPaarungNeuesSpiel } from "@/lib/resolve/duell-paarung";

const ENV = ["OLY_DUELL_PAARUNG", "NEXT_PUBLIC_OLY_DUELL_PAARUNG"] as const;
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

describe("duell-paarung: Stempel und Rueckweg", () => {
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
    expect(duellPaarungSchalter()).toBe("neu");
    process.env.OLY_DUELL_PAARUNG = "alt";
    expect(duellPaarungSchalter()).toBe("alt");
    process.env.OLY_DUELL_PAARUNG = "irgendwas";
    expect(duellPaarungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleDuellPaarungNeuesSpiel(spielstand());
    expect(gs.seasonState.duellPaarung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleDuellPaarung(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Marke bleibt unveraendert und rechnet alt", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleDuellPaarung(gs)).toBe(gs);
    expect(duellPaarungFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleDuellPaarungNeuesSpiel(spielstand());
    process.env.OLY_DUELL_PAARUNG = "alt";
    const mitRueckweg = stempleDuellPaarung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(duellPaarungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(duellPaarungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(duellPaarungFuer(stempleDuellPaarungNeuesSpiel(gs), "md-1")).toBe("alt");
  });
});
