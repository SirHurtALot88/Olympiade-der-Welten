import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  NOT_RESERVE_ERLOES_FREI,
  NOT_RESERVE_RUECKLAGE_FAKTOR,
  notReserveErloesFreiFuer,
  notReserveFuer,
  notReserveRuecklageFaktorFuer,
  notReserveSchalter,
  stempleNotReserve,
} from "@/lib/resolve/not-reserve";

const ENV = ["OLY_NOT_RESERVE", "NEXT_PUBLIC_OLY_NOT_RESERVE"] as const;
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

describe("not-reserve: Stempel und Rueckweg", () => {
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
    expect(notReserveSchalter()).toBe("neu");
    process.env.OLY_NOT_RESERVE = "alt";
    expect(notReserveSchalter()).toBe("alt");
    process.env.OLY_NOT_RESERVE = "irgendwas";
    expect(notReserveSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleNotReserve(spielstand());
    expect(gs.seasonState.notReserve).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleNotReserve(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleNotReserve(spielstand(["md-1"]));
    expect(notReserveFuer(gs, "md-1")).toBe("alt");
    expect(notReserveFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleNotReserve({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(notReserveFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleNotReserve(spielstand());
    process.env.OLY_NOT_RESERVE = "alt";
    const mitRueckweg = stempleNotReserve({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(notReserveFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(notReserveFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Modus (der Vorstand rechnet auch im Manager-Modus)", () => {
    const gs = stempleNotReserve({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never) as never as { seasonState: { notReserve?: unknown } };
    expect(gs.seasonState.notReserve).toBeTruthy();
  });

  it("Zahlen: neu 75 % Ruecklage, 90 % Verkaufserloes; alt 100 %", () => {
    const neu = stempleNotReserve(spielstand());
    expect(notReserveRuecklageFaktorFuer(neu)).toBe(NOT_RESERVE_RUECKLAGE_FAKTOR);
    expect(notReserveErloesFreiFuer(neu)).toBe(NOT_RESERVE_ERLOES_FREI);
    const alt = spielstand(["md-1"]);
    expect(notReserveRuecklageFaktorFuer(alt)).toBe(1);
    expect(notReserveErloesFreiFuer(alt)).toBe(1);
    expect(notReserveRuecklageFaktorFuer(null)).toBe(1);
  });
});
