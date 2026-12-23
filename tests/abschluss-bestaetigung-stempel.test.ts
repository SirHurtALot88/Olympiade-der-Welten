import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  stempleAbschlussBestaetigung,
  stempleAbschlussBestaetigungNeuesSpiel,
  abschlussBestaetigungAktivFuer,
  abschlussBestaetigungFuer,
  abschlussBestaetigungSchalter,
} from "@/lib/resolve/abschluss-bestaetigung";

const ENV = ["OLY_ABSCHLUSS_BESTAETIGUNG", "NEXT_PUBLIC_OLY_ABSCHLUSS_BESTAETIGUNG"] as const;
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

describe("abschluss-bestaetigung: Stempel und Rueckweg", () => {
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
    expect(abschlussBestaetigungSchalter()).toBe("neu");
    process.env.OLY_ABSCHLUSS_BESTAETIGUNG = "alt";
    expect(abschlussBestaetigungSchalter()).toBe("alt");
    process.env.OLY_ABSCHLUSS_BESTAETIGUNG = "irgendwas";
    expect(abschlussBestaetigungSchalter()).toBe("neu");
  });

  it("neues Spiel stempelt neu ab Saisonbeginn, idempotent", () => {
    const gs = stempleAbschlussBestaetigungNeuesSpiel(spielstand());
    expect(gs.seasonState.abschlussBestaetigung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAbschlussBestaetigungNeuesSpiel(gs)).toBe(gs);
    expect(abschlussBestaetigungAktivFuer(gs)).toBe(true);
  });

  it("ein laufender Spielstand bleibt alt, auch nach Laden und Saisonwechsel", () => {
    const gs = stempleAbschlussBestaetigung(spielstand(["md-1"]));
    expect(abschlussBestaetigungFuer(gs, "md-2")).toBe("alt");
    expect(abschlussBestaetigungAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; alt-sofort sofort", () => {
    const gs = stempleAbschlussBestaetigungNeuesSpiel(spielstand());
    process.env.OLY_ABSCHLUSS_BESTAETIGUNG = "alt";
    const mitRueckweg = stempleAbschlussBestaetigung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(abschlussBestaetigungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(abschlussBestaetigungFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_ABSCHLUSS_BESTAETIGUNG = "alt-sofort";
    expect(abschlussBestaetigungAktivFuer(gs)).toBe(false);
  });
});
