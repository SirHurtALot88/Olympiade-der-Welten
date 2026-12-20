import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { geldKreislaufFuer, geldKreislaufSchalter, stempleGeldKreislauf } from "@/lib/resolve/geld-kreislauf";

const ENV = ["OLY_GELD_KREISLAUF", "NEXT_PUBLIC_OLY_GELD_KREISLAUF"] as const;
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

describe("geld-kreislauf: Stempel und Rueckweg", () => {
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
    expect(geldKreislaufSchalter()).toBe("neu");
    process.env.OLY_GELD_KREISLAUF = "alt";
    expect(geldKreislaufSchalter()).toBe("alt");
    process.env.OLY_GELD_KREISLAUF = "irgendwas";
    expect(geldKreislaufSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleGeldKreislauf(spielstand());
    expect(gs.seasonState.geldKreislauf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleGeldKreislauf(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleGeldKreislauf(spielstand(["md-1"]));
    expect(geldKreislaufFuer(gs, "md-1")).toBe("alt");
    expect(geldKreislaufFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleGeldKreislauf({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(geldKreislaufFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleGeldKreislauf(spielstand());
    process.env.OLY_GELD_KREISLAUF = "alt";
    const mitRueckweg = stempleGeldKreislauf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(geldKreislaufFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(geldKreislaufFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Modus (vertragsende und Verkauf gibt es auch im Manager-Modus)", () => {
    const gs = stempleGeldKreislauf({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never) as never as { seasonState: { geldKreislauf?: unknown } };
    expect(gs.seasonState.geldKreislauf).toBeTruthy();
  });
});
