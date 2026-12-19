import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { alterRegelFuer, alterRegelSchalter, stempleAlterRegel } from "@/lib/resolve/alter-regel";

const ENV = ["OLY_ALTER", "NEXT_PUBLIC_OLY_ALTER"] as const;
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

describe("alter-regel: Stempel und Rueckweg", () => {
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
    expect(alterRegelSchalter()).toBe("neu");
    process.env.OLY_ALTER = "alt";
    expect(alterRegelSchalter()).toBe("alt");
    process.env.OLY_ALTER = "irgendwas";
    expect(alterRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAlterRegel(spielstand());
    expect(gs.seasonState.alterRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAlterRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleAlterRegel(spielstand(["md-1"]));
    expect(alterRegelFuer(gs, "md-1")).toBe("alt");
    expect(alterRegelFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAlterRegel(spielstand());
    process.env.OLY_ALTER = "alt";
    const mitRueckweg = stempleAlterRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(alterRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(alterRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Stempel \"gilt nicht\", nie ein Alter", () => {
    const gs = stempleAlterRegel({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(gs.seasonState.alterRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(alterRegelFuer(gs, "md-1")).toBe("alt");
    process.env.OLY_ALTER = "neu";
    expect(alterRegelFuer(gs, "md-2")).toBe("alt");
  });
});
