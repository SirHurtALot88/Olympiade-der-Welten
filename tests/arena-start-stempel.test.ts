import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { arenaStartFuer, arenaStartSchalter, stempleArenaStart } from "@/lib/resolve/arena-start";

const ENV = ["OLY_ARENA_START", "NEXT_PUBLIC_OLY_ARENA_START"] as const;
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

describe("arena-start: Stempel und Rueckweg", () => {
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
    expect(arenaStartSchalter()).toBe("neu");
    process.env.OLY_ARENA_START = "alt";
    expect(arenaStartSchalter()).toBe("alt");
    process.env.OLY_ARENA_START = "irgendwas";
    expect(arenaStartSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleArenaStart(spielstand());
    expect(gs.seasonState.arenaStart).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleArenaStart(gs)).toBe(gs);
  });

  it("laufender Spielstand: bleibt die ganze laufende Saison alt (nur neue Spiele), ab der naechsten Saison neu", () => {
    const gs = stempleArenaStart(spielstand(["md-1"]));
    expect(arenaStartFuer(gs, "md-1")).toBe("alt");
    expect(arenaStartFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleArenaStart({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(arenaStartFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleArenaStart(spielstand());
    process.env.OLY_ARENA_START = "alt";
    const mitRueckweg = stempleArenaStart({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(arenaStartFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(arenaStartFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird wie jeder andere gestempelt (Regel ist nicht auf den Battle-Modus beschraenkt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleArenaStart(gs).seasonState.arenaStart).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
