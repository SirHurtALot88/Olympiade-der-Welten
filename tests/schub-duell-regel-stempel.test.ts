import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { schubDuellAktivFuer, schubDuellRegelFuer, schubDuellRegelSchalter, stempleSchubDuellRegel } from "@/lib/resolve/schub-duell-regel";

const ENV = ["OLY_SCHUB_DUELL", "NEXT_PUBLIC_OLY_SCHUB_DUELL"] as const;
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

describe("schub-duell-regel: Stempel und Rueckweg (Standard aus)", () => {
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
    expect(schubDuellRegelSchalter()).toBe("alt");
    process.env.OLY_SCHUB_DUELL = "an";
    expect(schubDuellRegelSchalter()).toBe("neu");
    process.env.OLY_SCHUB_DUELL = "aus";
    expect(schubDuellRegelSchalter()).toBe("alt");
  });

  it("neues Spiel ohne Schalter: Stempel alt ab Saisonbeginn, kein Schub-Duell, idempotent", () => {
    const gs = stempleSchubDuellRegel(spielstand());
    expect(gs.seasonState.schubDuellRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleSchubDuellRegel(gs)).toBe(gs);
    expect(schubDuellRegelFuer(gs, "md-1")).toBe("alt");
    expect(schubDuellAktivFuer(gs, "md-1")).toBe(false);
  });

  it("neues Spiel mit Schalter an: ab Saison 1 aktiv", () => {
    process.env.OLY_SCHUB_DUELL = "an";
    const gs = stempleSchubDuellRegel(spielstand());
    expect(schubDuellRegelFuer(gs, "md-1")).toBe("neu");
    expect(schubDuellAktivFuer(gs, "md-3")).toBe(true);
  });

  it("laufender Spielstand: Schalter an wirkt erst ab dem naechsten Saisonwechsel, nie mitten in der Saison", () => {
    process.env.OLY_SCHUB_DUELL = "an";
    const gs = stempleSchubDuellRegel(spielstand(["md-1"]));
    expect(schubDuellRegelFuer(gs, "md-1")).toBe("alt");
    expect(schubDuellRegelFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter aus nach an wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_SCHUB_DUELL = "an";
    const gs = stempleSchubDuellRegel(spielstand());
    process.env.OLY_SCHUB_DUELL = "aus";
    const mitRueckweg = stempleSchubDuellRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(schubDuellRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(schubDuellRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird genauso gestempelt (Standard alt)", () => {
    const gs = stempleSchubDuellRegel(spielstand([], "manager"));
    expect(schubDuellRegelFuer(gs, "md-1")).toBe("alt");
  });
});
