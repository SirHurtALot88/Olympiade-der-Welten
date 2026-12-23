import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kampfRollenFuer, kampfRollenSchalter, stempleKampfRollen, stempleKampfRollenNeuesSpiel } from "@/lib/resolve/kampf-rollen";

const ENV = ["OLY_KAMPF_ROLLEN", "NEXT_PUBLIC_OLY_KAMPF_ROLLEN"] as const;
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

describe("kampf-rollen: Stempel und Rueckweg", () => {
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
    expect(kampfRollenSchalter()).toBe("neu");
    process.env.OLY_KAMPF_ROLLEN = "alt";
    expect(kampfRollenSchalter()).toBe("alt");
    process.env.OLY_KAMPF_ROLLEN = "irgendwas";
    expect(kampfRollenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent, Laden laesst ihn stehen", () => {
    const gs = stempleKampfRollenNeuesSpiel(spielstand());
    expect(gs.seasonState.kampfRollen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKampfRollenNeuesSpiel(gs)).toBe(gs);
    expect(stempleKampfRollen(gs)).toBe(gs);
    expect(kampfRollenFuer(gs, "md-1")).toBe("neu");
  });

  it("laufender Spielstand bleibt alt, auch ueber den Saisonwechsel", () => {
    expect(kampfRollenFuer(spielstand(), "md-1")).toBe("alt");
    const gs = stempleKampfRollen(spielstand(["md-1"]));
    expect(kampfRollenFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleKampfRollen({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(kampfRollenFuer(naechste, "md-1")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKampfRollenNeuesSpiel(spielstand());
    process.env.OLY_KAMPF_ROLLEN = "alt";
    const mitRueckweg = stempleKampfRollen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kampfRollenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kampfRollenFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleKampfRollen(gs)).toBe(gs);
  });
});
