import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vertrauenAktuellAktivFuer, vertrauenAktuellFuer, vertrauenAktuellSchalter, stempleVertrauenAktuell, stempleVertrauenAktuellNeuesSpiel } from "@/lib/resolve/vertrauen-aktuell";

const ENV = ["OLY_VERTRAUEN_AKTUELL", "NEXT_PUBLIC_OLY_VERTRAUEN_AKTUELL"] as const;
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

describe("vertrauen-aktuell: Stempel und Rueckweg", () => {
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
    expect(vertrauenAktuellSchalter()).toBe("neu");
    process.env.OLY_VERTRAUEN_AKTUELL = "alt";
    expect(vertrauenAktuellSchalter()).toBe("alt");
    process.env.OLY_VERTRAUEN_AKTUELL = "irgendwas";
    expect(vertrauenAktuellSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVertrauenAktuellNeuesSpiel(spielstand());
    expect(gs.seasonState.vertrauenAktuell).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVertrauenAktuellNeuesSpiel(gs)).toBe(gs);
    expect(vertrauenAktuellAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt: Laden und Spieltag schalten nie auf neu", () => {
    const gs = stempleVertrauenAktuell(spielstand(["md-1"]));
    expect(vertrauenAktuellFuer(gs, "md-2")).toBe("alt");
    expect(vertrauenAktuellAktivFuer(gs)).toBe(false);
    expect(vertrauenAktuellAktivFuer(spielstand())).toBe(false);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, die Notbremse sofort", () => {
    const gs = stempleVertrauenAktuellNeuesSpiel(spielstand());
    process.env.OLY_VERTRAUEN_AKTUELL = "alt";
    const mitRueckweg = stempleVertrauenAktuell({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vertrauenAktuellFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vertrauenAktuellFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_VERTRAUEN_AKTUELL = "alt-sofort";
    expect(vertrauenAktuellAktivFuer(gs)).toBe(false);
  });
});
