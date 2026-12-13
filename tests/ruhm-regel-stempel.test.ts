import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ruhmRegelFuer, ruhmRegelSchalter, stempleRuhmRegel } from "@/lib/resolve/ruhm-regel";

const ENV = ["OLY_RUHM_REGEL", "NEXT_PUBLIC_OLY_RUHM_REGEL"] as const;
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

describe("ruhm-regel: Stempel und Rueckweg", () => {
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
    expect(ruhmRegelSchalter()).toBe("neu");
    process.env.OLY_RUHM_REGEL = "alt";
    expect(ruhmRegelSchalter()).toBe("alt");
    process.env.OLY_RUHM_REGEL = "irgendwas";
    expect(ruhmRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleRuhmRegel(spielstand());
    expect(gs.seasonState.ruhmRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleRuhmRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleRuhmRegel(spielstand(["md-1"]));
    expect(ruhmRegelFuer(gs, "md-1")).toBe("alt");
    expect(ruhmRegelFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleRuhmRegel(spielstand());
    process.env.OLY_RUHM_REGEL = "alt";
    const mitRueckweg = stempleRuhmRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(ruhmRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(ruhmRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird auch gestempelt (O8: kein Spielstand ohne eindeutigen Stempel)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    const gestempelt = stempleRuhmRegel(gs) as unknown as { seasonState: Record<string, unknown> };
    expect(gestempelt.seasonState.ruhmRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(ruhmRegelFuer(gestempelt as never, "md-1")).toBe("neu");
  });
});
