import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ereignisseAktivFuer, ereignisseFuer, ereignisseSchalter, stempleEreignisse, stempleEreignisseNeuesSpiel } from "@/lib/resolve/ereignisse";

const ENV = ["OLY_EREIGNISSE", "NEXT_PUBLIC_OLY_EREIGNISSE"] as const;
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

describe("ereignisse: Stempel und Rueckweg (nur neue Spiele)", () => {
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
    expect(ereignisseSchalter()).toBe("neu");
    process.env.OLY_EREIGNISSE = "alt";
    expect(ereignisseSchalter()).toBe("alt");
  });

  it("neues Spiel: Ereignisse ab Saisonbeginn, idempotent", () => {
    const gs = stempleEreignisseNeuesSpiel(spielstand());
    expect(ereignisseAktivFuer(gs)).toBe(true);
    expect(stempleEreignisseNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Marke bleibt ohne Ereignisse", () => {
    const gs = stempleEreignisse(spielstand(["md-1"]));
    expect(ereignisseFuer(gs, "md-2")).toBe("alt");
    expect(ereignisseAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag; Notbremse sofort", () => {
    const gs = stempleEreignisseNeuesSpiel(spielstand());
    process.env.OLY_EREIGNISSE = "alt";
    const mitRueckweg = stempleEreignisse({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(ereignisseFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(ereignisseFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_EREIGNISSE = "alt-sofort";
    expect(ereignisseAktivFuer(gs)).toBe(false);
  });
});
