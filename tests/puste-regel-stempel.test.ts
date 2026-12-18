import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pusteKernAktivFuer, pusteRegelFuer, pusteRegelSchalter, stemplePusteRegel } from "@/lib/resolve/puste-regel";

const ENV = ["OLY_PUSTE", "NEXT_PUBLIC_OLY_PUSTE"] as const;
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

describe("puste-regel: Stempel und Rueckweg (Standard aus)", () => {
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
    expect(pusteRegelSchalter()).toBe("alt");
    process.env.OLY_PUSTE = "an";
    expect(pusteRegelSchalter()).toBe("neu");
    process.env.OLY_PUSTE = "aus";
    expect(pusteRegelSchalter()).toBe("alt");
  });

  it("neues Spiel ohne Schalter: Stempel alt ab Saisonbeginn, Puste-Kern aus, idempotent", () => {
    const gs = stemplePusteRegel(spielstand());
    expect(gs.seasonState.pusteRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stemplePusteRegel(gs)).toBe(gs);
    expect(pusteRegelFuer(gs, "md-1")).toBe("alt");
    expect(pusteKernAktivFuer(gs, "md-1")).toBe(false);
  });

  it("neues Spiel mit Schalter an: ab Saison 1 der Puste-Kern an", () => {
    process.env.OLY_PUSTE = "an";
    const gs = stemplePusteRegel(spielstand());
    expect(pusteRegelFuer(gs, "md-1")).toBe("neu");
    expect(pusteKernAktivFuer(gs, "md-3")).toBe(true);
  });

  it("laufender Spielstand: Schalter an wirkt erst ab dem naechsten Saisonwechsel, nie mitten in der Saison", () => {
    process.env.OLY_PUSTE = "an";
    const gs = stemplePusteRegel(spielstand(["md-1"]));
    expect(pusteRegelFuer(gs, "md-1")).toBe("alt");
    expect(pusteRegelFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter aus nach an wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_PUSTE = "an";
    const gs = stemplePusteRegel(spielstand());
    process.env.OLY_PUSTE = "aus";
    const mitRueckweg = stemplePusteRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(pusteRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(pusteRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird genauso gestempelt (Standard alt)", () => {
    const gs = stemplePusteRegel(spielstand([], "manager"));
    expect(pusteRegelFuer(gs, "md-1")).toBe("alt");
  });
});
