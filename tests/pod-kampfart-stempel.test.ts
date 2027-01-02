import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { podKampfartFuer, podKampfartSchalter, podKampfartWeglassen, stemplePodKampfart } from "@/lib/resolve/pod-kampfart";

const ENV = ["OLY_POD_KAMPFART", "NEXT_PUBLIC_OLY_POD_KAMPFART"] as const;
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

describe("pod-kampfart: Stempel und Rueckweg", () => {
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
    expect(podKampfartSchalter()).toBe("neu");
    process.env.OLY_POD_KAMPFART = "alt";
    expect(podKampfartSchalter()).toBe("alt");
    process.env.OLY_POD_KAMPFART = "irgendwas";
    expect(podKampfartSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stemplePodKampfart(spielstand());
    expect(gs.seasonState.podKampfart).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stemplePodKampfart(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stemplePodKampfart(spielstand(["md-1"]));
    expect(podKampfartFuer(gs, "md-1")).toBe("alt");
    expect(podKampfartFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stemplePodKampfart(spielstand());
    process.env.OLY_POD_KAMPFART = "alt";
    const mitRueckweg = stemplePodKampfart({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(podKampfartFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(podKampfartFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Anzeige laesst die Kampfart nur an einem alt gebuchten Spieltag ohne TDM und I-Spy weg", () => {
    const mitPlan = (d1: string, d2: string) => {
      const gs = stemplePodKampfart(spielstand(["md-1"])) as never as { seasonState: object };
      return { ...gs, seasonState: { ...gs.seasonState, disciplineSchedule: ["md-1", "md-2"].map((matchdayId) => ({ matchdayId, discipline1: { disciplineId: d1 }, discipline2: { disciplineId: d2 } })) } } as never;
    };
    expect(podKampfartWeglassen(mitPlan("battlefield", "tennis"), "alle", "md-1")).toBe(true);
    expect(podKampfartWeglassen(mitPlan("battlefield", "tennis"), "alle", "md-2")).toBe(false);
    expect(podKampfartWeglassen(mitPlan("mini-dm", "tdm"), "alle", "md-1")).toBe(false);
    expect(podKampfartWeglassen(mitPlan("hockey", "tennis"), "alle", "md-1")).toBe(false);
    expect(podKampfartWeglassen(mitPlan("battlefield", "tennis"), "tdm", "md-1")).toBe(false);
  });
});
