import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tdmWendigkeitFuer, tdmWendigkeitSchalter, stempleTdmWendigkeit } from "@/lib/resolve/tdm-wendigkeit";

const ENV = ["OLY_TDM_WENDIGKEIT", "NEXT_PUBLIC_OLY_TDM_WENDIGKEIT"] as const;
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

describe("tdm-wendigkeit: Stempel und Rueckweg", () => {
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
    expect(tdmWendigkeitSchalter()).toBe("neu");
    process.env.OLY_TDM_WENDIGKEIT = "alt";
    expect(tdmWendigkeitSchalter()).toBe("alt");
    process.env.OLY_TDM_WENDIGKEIT = "irgendwas";
    expect(tdmWendigkeitSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleTdmWendigkeit(spielstand());
    expect(gs.seasonState.tdmWendigkeit).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTdmWendigkeit(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleTdmWendigkeit(spielstand(["md-1"]));
    expect(tdmWendigkeitFuer(gs, "md-1")).toBe("alt");
    expect(tdmWendigkeitFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTdmWendigkeit(spielstand());
    process.env.OLY_TDM_WENDIGKEIT = "alt";
    const mitRueckweg = stempleTdmWendigkeit({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(tdmWendigkeitFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(tdmWendigkeitFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleTdmWendigkeit(gs)).toBe(gs);
  });
});
