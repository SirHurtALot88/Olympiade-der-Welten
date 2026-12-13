import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bahnKontaktFuer, bahnKontaktSchalter, stempleBahnKontakt } from "@/lib/resolve/bahn-kontakt";

const ENV = ["OLY_BAHN_KONTAKT", "NEXT_PUBLIC_OLY_BAHN_KONTAKT"] as const;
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

describe("bahn-kontakt: Stempel und Rueckweg", () => {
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
    expect(bahnKontaktSchalter()).toBe("neu");
    process.env.OLY_BAHN_KONTAKT = "alt";
    expect(bahnKontaktSchalter()).toBe("alt");
    process.env.OLY_BAHN_KONTAKT = "irgendwas";
    expect(bahnKontaktSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleBahnKontakt(spielstand());
    expect(gs.seasonState.bahnKontakt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleBahnKontakt(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleBahnKontakt(spielstand(["md-1"]));
    expect(bahnKontaktFuer(gs, "md-1")).toBe("alt");
    expect(bahnKontaktFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleBahnKontakt(spielstand());
    process.env.OLY_BAHN_KONTAKT = "alt";
    const mitRueckweg = stempleBahnKontakt({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(bahnKontaktFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(bahnKontaktFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand bekommt nie den neuen Kontakt (nur Battle)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(bahnKontaktFuer(stempleBahnKontakt(gs), "md-1")).toBe("alt");
  });
});
