import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { erloesNachFreigabeFuer, erloesNachFreigabeSchalter, stempleErloesNachFreigabe } from "@/lib/resolve/erloes-nach-freigabe";

const ENV = ["OLY_ERLOES_NACH_FREIGABE", "NEXT_PUBLIC_OLY_ERLOES_NACH_FREIGABE"] as const;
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

describe("erloes-nach-freigabe: Stempel und Rueckweg", () => {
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
    expect(erloesNachFreigabeSchalter()).toBe("neu");
    process.env.OLY_ERLOES_NACH_FREIGABE = "alt";
    expect(erloesNachFreigabeSchalter()).toBe("alt");
    process.env.OLY_ERLOES_NACH_FREIGABE = "irgendwas";
    expect(erloesNachFreigabeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleErloesNachFreigabe(spielstand());
    expect(gs.seasonState.erloesNachFreigabe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleErloesNachFreigabe(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleErloesNachFreigabe(spielstand(["md-1"]));
    expect(erloesNachFreigabeFuer(gs, "md-1")).toBe("alt");
    expect(erloesNachFreigabeFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleErloesNachFreigabe(spielstand());
    process.env.OLY_ERLOES_NACH_FREIGABE = "alt";
    const mitRueckweg = stempleErloesNachFreigabe({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(erloesNachFreigabeFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(erloesNachFreigabeFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird auch gestempelt", () => {
    const gs = stempleErloesNachFreigabe({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never) as never as { seasonState: { erloesNachFreigabe?: unknown } };
    expect(gs.seasonState.erloesNachFreigabe).toBeTruthy();
  });
});
