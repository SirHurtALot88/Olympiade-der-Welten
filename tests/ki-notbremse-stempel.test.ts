import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiNotbremseFuer, kiNotbremseSchalter, stempleKiNotbremse } from "@/lib/resolve/ki-notbremse";

const ENV = ["OLY_KI_NOTBREMSE", "NEXT_PUBLIC_OLY_KI_NOTBREMSE"] as const;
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

describe("ki-notbremse: Stempel und Rueckweg", () => {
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
    expect(kiNotbremseSchalter()).toBe("neu");
    process.env.OLY_KI_NOTBREMSE = "alt";
    expect(kiNotbremseSchalter()).toBe("alt");
    process.env.OLY_KI_NOTBREMSE = "irgendwas";
    expect(kiNotbremseSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiNotbremse(spielstand());
    expect(gs.seasonState.kiNotbremse).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiNotbremse(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiNotbremse(spielstand(["md-1"]));
    expect(kiNotbremseFuer(gs, "md-1")).toBe("alt");
    expect(kiNotbremseFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiNotbremse(spielstand());
    process.env.OLY_KI_NOTBREMSE = "alt";
    const mitRueckweg = stempleKiNotbremse({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiNotbremseFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiNotbremseFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt auch ausserhalb des Battle-Modus", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(kiNotbremseFuer(stempleKiNotbremse(gs), "md-1")).toBe("neu");
  });
});
