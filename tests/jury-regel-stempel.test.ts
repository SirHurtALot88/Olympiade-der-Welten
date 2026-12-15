import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { juryParameterFuer, juryRegelFuer, juryRegelSchalter, stempleJuryRegel } from "@/lib/resolve/jury-regel";
import { JURY_PARAMETER_ALT, JURY_PARAMETER_NEU } from "@/lib/resolve/jury-wertung";

const ENV = ["OLY_JURY", "NEXT_PUBLIC_OLY_JURY"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], modus = "battle") {
  return {
    scenarioMeta: { gameMode: modus },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("jury-regel: Stempel und Rueckweg (Standard aus)", () => {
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

  it("Schalter: leer = alt (aus), an/neu = neu, alt/aus = alt", () => {
    expect(juryRegelSchalter()).toBe("alt");
    process.env.OLY_JURY = "an";
    expect(juryRegelSchalter()).toBe("neu");
    process.env.OLY_JURY = "aus";
    expect(juryRegelSchalter()).toBe("alt");
  });

  it("neues Spiel ohne Schalter: Stempel alt ab Saisonbeginn, Jury wie heute, idempotent", () => {
    const gs = stempleJuryRegel(spielstand());
    expect(gs.seasonState.juryRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleJuryRegel(gs)).toBe(gs);
    expect(juryRegelFuer(gs, "md-1")).toBe("alt");
    expect(juryParameterFuer(gs, "md-1")).toEqual(JURY_PARAMETER_ALT);
  });

  it("neues Spiel mit Schalter an: ab Saison 1 die neue Jury", () => {
    process.env.OLY_JURY = "an";
    const gs = stempleJuryRegel(spielstand());
    expect(juryRegelFuer(gs, "md-1")).toBe("neu");
    expect(juryParameterFuer(gs, "md-3")).toEqual(JURY_PARAMETER_NEU);
  });

  it("laufender Spielstand: Schalter an wirkt erst ab dem naechsten Saisonwechsel, nie mitten in der Saison", () => {
    process.env.OLY_JURY = "an";
    const gs = stempleJuryRegel(spielstand(["md-1"]));
    expect(juryRegelFuer(gs, "md-1")).toBe("alt");
    expect(juryRegelFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter aus nach an wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_JURY = "an";
    const gs = stempleJuryRegel(spielstand());
    process.env.OLY_JURY = "aus";
    const mitRueckweg = stempleJuryRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(juryRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(juryRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird genauso gestempelt (Standard alt)", () => {
    const gs = stempleJuryRegel(spielstand([], "manager"));
    expect(juryRegelFuer(gs, "md-1")).toBe("alt");
  });
});
