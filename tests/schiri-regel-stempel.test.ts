import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { schiriAktivFuer, schiriRegelFuer, schiriRegelSchalter, stempleSchiriRegel } from "@/lib/resolve/schiri-regel";

const ENV = ["OLY_SCHIRI", "NEXT_PUBLIC_OLY_SCHIRI"] as const;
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

describe("schiri-regel: Stempel und Rueckweg (Standard aus)", () => {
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
    expect(schiriRegelSchalter()).toBe("alt");
    process.env.OLY_SCHIRI = "an";
    expect(schiriRegelSchalter()).toBe("neu");
    process.env.OLY_SCHIRI = "aus";
    expect(schiriRegelSchalter()).toBe("alt");
  });

  it("neues Spiel ohne Schalter: Stempel alt ab Saisonbeginn, keine Schiedsrichter, idempotent", () => {
    const gs = stempleSchiriRegel(spielstand());
    expect(gs.seasonState.schiriRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleSchiriRegel(gs)).toBe(gs);
    expect(schiriRegelFuer(gs, "md-1")).toBe("alt");
    expect(schiriAktivFuer(gs, "md-1")).toBe(false);
  });

  it("neues Spiel mit Schalter an: ab Saison 1 die Schiedsrichter aktiv", () => {
    process.env.OLY_SCHIRI = "an";
    const gs = stempleSchiriRegel(spielstand());
    expect(schiriRegelFuer(gs, "md-1")).toBe("neu");
    expect(schiriAktivFuer(gs, "md-3")).toBe(true);
  });

  it("laufender Spielstand: Schalter an wirkt erst ab dem naechsten Saisonwechsel, nie mitten in der Saison", () => {
    process.env.OLY_SCHIRI = "an";
    const gs = stempleSchiriRegel(spielstand(["md-1"]));
    expect(schiriRegelFuer(gs, "md-1")).toBe("alt");
    expect(schiriRegelFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter aus nach an wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_SCHIRI = "an";
    const gs = stempleSchiriRegel(spielstand());
    process.env.OLY_SCHIRI = "aus";
    const mitRueckweg = stempleSchiriRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(schiriRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(schiriRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird genauso gestempelt (Standard alt)", () => {
    const gs = stempleSchiriRegel(spielstand([], "manager"));
    expect(schiriRegelFuer(gs, "md-1")).toBe("alt");
  });
});
