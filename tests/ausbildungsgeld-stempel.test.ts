import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ausbildungsgeldAktivFuer, ausbildungsgeldSchalter, stempleAusbildungsgeld, stempleAusbildungsgeldNeuesSpiel } from "@/lib/resolve/ausbildungsgeld";

const ENV = ["OLY_AUSBILDUNGSGELD", "NEXT_PUBLIC_OLY_AUSBILDUNGSGELD"] as const;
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

describe("ausbildungsgeld: Stempel und Rueckweg", () => {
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
    expect(ausbildungsgeldSchalter()).toBe("neu");
    process.env.OLY_AUSBILDUNGSGELD = "alt";
    expect(ausbildungsgeldSchalter()).toBe("alt");
    process.env.OLY_AUSBILDUNGSGELD = "irgendwas";
    expect(ausbildungsgeldSchalter()).toBe("neu");
  });

  it("neues Spiel stempelt neu, idempotent", () => {
    const gs = stempleAusbildungsgeldNeuesSpiel(spielstand());
    expect(ausbildungsgeldAktivFuer(gs)).toBe(true);
    expect(stempleAusbildungsgeldNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt alt", () => {
    expect(ausbildungsgeldAktivFuer(stempleAusbildungsgeld(spielstand(["md-1"])))).toBe(false);
  });

  it("Notbremse wirkt sofort", () => {
    const gs = stempleAusbildungsgeldNeuesSpiel(spielstand());
    process.env.OLY_AUSBILDUNGSGELD = "alt-sofort";
    expect(ausbildungsgeldAktivFuer(gs)).toBe(false);
  });
});
