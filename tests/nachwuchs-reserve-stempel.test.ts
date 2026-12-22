import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nachwuchsReserveFuer, nachwuchsReserveSchalter, stempleNachwuchsReserve, stempleNachwuchsReserveNeuesSpiel } from "@/lib/resolve/nachwuchs-reserve";

const ENV = ["OLY_NACHWUCHS", "NEXT_PUBLIC_OLY_NACHWUCHS"] as const;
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

describe("nachwuchs-reserve: Stempel und Rueckweg", () => {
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
    expect(nachwuchsReserveSchalter()).toBe("neu");
    process.env.OLY_NACHWUCHS = "alt";
    expect(nachwuchsReserveSchalter()).toBe("alt");
    process.env.OLY_NACHWUCHS = "irgendwas";
    expect(nachwuchsReserveSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleNachwuchsReserveNeuesSpiel(spielstand());
    expect(gs.seasonState.nachwuchsReserve).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleNachwuchsReserveNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt alt, auch beim Laden", () => {
    const gs = stempleNachwuchsReserve(spielstand(["md-1"]));
    expect(nachwuchsReserveFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleNachwuchsReserveNeuesSpiel(spielstand());
    process.env.OLY_NACHWUCHS = "alt";
    const mitRueckweg = stempleNachwuchsReserve({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(nachwuchsReserveFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(nachwuchsReserveFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand bleibt alt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(nachwuchsReserveFuer(stempleNachwuchsReserveNeuesSpiel(gs), "md-1")).toBe("alt");
  });
});
