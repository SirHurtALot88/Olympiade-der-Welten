import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleVertragslosWeiterverkauf, stempleVertragslosWeiterverkaufNeuesSpiel, vertragslosWeiterverkaufAktivFuer, vertragslosWeiterverkaufFuer, vertragslosWeiterverkaufSchalter } from "@/lib/resolve/vertragslos-weiterverkauf";

const ENV = ["OLY_VERTRAGSLOS_WEITERVERKAUF", "NEXT_PUBLIC_OLY_VERTRAGSLOS_WEITERVERKAUF"] as const;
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

describe("vertragslos-weiterverkauf: Stempel und Rueckweg", () => {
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
    expect(vertragslosWeiterverkaufSchalter()).toBe("neu");
    process.env.OLY_VERTRAGSLOS_WEITERVERKAUF = "alt";
    expect(vertragslosWeiterverkaufSchalter()).toBe("alt");
    process.env.OLY_VERTRAGSLOS_WEITERVERKAUF = "irgendwas";
    expect(vertragslosWeiterverkaufSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVertragslosWeiterverkaufNeuesSpiel(spielstand());
    expect(gs.seasonState.vertragslosWeiterverkauf).toEqual({ seasonId: "season-1", ursprung: "neu", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVertragslosWeiterverkaufNeuesSpiel(gs)).toBe(gs);
    expect(vertragslosWeiterverkaufAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch nach Laden und Spieltag", () => {
    const gs = stempleVertragslosWeiterverkauf(spielstand(["md-1"]));
    expect(vertragslosWeiterverkaufFuer(gs, "md-1")).toBe("alt");
    expect(vertragslosWeiterverkaufFuer(gs, "md-2")).toBe("alt");
    expect(vertragslosWeiterverkaufAktivFuer(spielstand())).toBe(false);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVertragslosWeiterverkaufNeuesSpiel(spielstand());
    process.env.OLY_VERTRAGSLOS_WEITERVERKAUF = "alt";
    const mitRueckweg = stempleVertragslosWeiterverkauf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vertragslosWeiterverkaufFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vertragslosWeiterverkaufFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse alt-sofort schaltet sofort ab", () => {
    const gs = stempleVertragslosWeiterverkaufNeuesSpiel(spielstand());
    process.env.OLY_VERTRAGSLOS_WEITERVERKAUF = "alt-sofort";
    expect(vertragslosWeiterverkaufAktivFuer(gs)).toBe(false);
  });
});
