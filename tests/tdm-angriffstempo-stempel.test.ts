import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tdmAngriffstempoFuer, tdmAngriffstempoSchalter, stempleTdmAngriffstempo } from "@/lib/resolve/tdm-angriffstempo";

const ENV = ["OLY_TDM_ANGRIFFSTEMPO", "NEXT_PUBLIC_OLY_TDM_ANGRIFFSTEMPO"] as const;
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

describe("tdm-angriffstempo: Stempel und Rueckweg", () => {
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
    expect(tdmAngriffstempoSchalter()).toBe("neu");
    process.env.OLY_TDM_ANGRIFFSTEMPO = "alt";
    expect(tdmAngriffstempoSchalter()).toBe("alt");
    process.env.OLY_TDM_ANGRIFFSTEMPO = "irgendwas";
    expect(tdmAngriffstempoSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleTdmAngriffstempo(spielstand());
    expect(gs.seasonState.tdmAngriffstempo).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTdmAngriffstempo(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleTdmAngriffstempo(spielstand(["md-1"]));
    expect(tdmAngriffstempoFuer(gs, "md-1")).toBe("alt");
    expect(tdmAngriffstempoFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTdmAngriffstempo(spielstand());
    process.env.OLY_TDM_ANGRIFFSTEMPO = "alt";
    const mitRueckweg = stempleTdmAngriffstempo({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(tdmAngriffstempoFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(tdmAngriffstempoFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleTdmAngriffstempo(gs)).toBe(gs);
  });
});
