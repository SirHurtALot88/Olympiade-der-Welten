import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleZuHaben, stempleZuHabenNeuesSpiel, zuHabenAktivFuer, zuHabenFuer, zuHabenSchalter } from "@/lib/resolve/zu-haben";

const ENV = ["OLY_ZU_HABEN", "NEXT_PUBLIC_OLY_ZU_HABEN"] as const;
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

describe("zu-haben: Stempel und Rueckweg", () => {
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
    expect(zuHabenSchalter()).toBe("neu");
    process.env.OLY_ZU_HABEN = "alt";
    expect(zuHabenSchalter()).toBe("alt");
    process.env.OLY_ZU_HABEN = "irgendwas";
    expect(zuHabenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleZuHabenNeuesSpiel(spielstand());
    expect(gs.seasonState.zuHaben).toEqual({ seasonId: "season-1", ursprung: "neu", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleZuHabenNeuesSpiel(gs)).toBe(gs);
    expect(zuHabenAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch nach Laden und Spieltag", () => {
    const gs = stempleZuHaben(spielstand(["md-1"]));
    expect(zuHabenFuer(gs, "md-1")).toBe("alt");
    expect(zuHabenFuer(gs, "md-2")).toBe("alt");
    expect(zuHabenAktivFuer(spielstand())).toBe(false);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleZuHabenNeuesSpiel(spielstand());
    process.env.OLY_ZU_HABEN = "alt";
    const mitRueckweg = stempleZuHaben({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(zuHabenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(zuHabenFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse alt-sofort schaltet sofort ab", () => {
    const gs = stempleZuHabenNeuesSpiel(spielstand());
    process.env.OLY_ZU_HABEN = "alt-sofort";
    expect(zuHabenAktivFuer(gs)).toBe(false);
  });
});
