import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { dreiPunkteFuer, dreiPunkteSchalter, istGrosseDisziplin, siegPunkteFuer, stempleDreiPunkte, teamPunkteMitDreiPunkte } from "@/lib/resolve/drei-punkte";

const ENV = ["OLY_DREI_PUNKTE", "NEXT_PUBLIC_OLY_DREI_PUNKTE"] as const;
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

describe("drei-punkte: Stempel und Rueckweg", () => {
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
    expect(dreiPunkteSchalter()).toBe("neu");
    process.env.OLY_DREI_PUNKTE = "alt";
    expect(dreiPunkteSchalter()).toBe("alt");
    process.env.OLY_DREI_PUNKTE = "irgendwas";
    expect(dreiPunkteSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleDreiPunkte(spielstand());
    expect(gs.seasonState.dreiPunkte).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleDreiPunkte(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt, erst der Saisonwechsel bringt die Regel", () => {
    const gs = stempleDreiPunkte(spielstand(["md-1"]));
    expect(dreiPunkteFuer(gs, "md-1")).toBe("alt");
    expect(dreiPunkteFuer(gs, "md-2")).toBe("alt");
    expect(dreiPunkteFuer(gs, "md-3")).toBe("alt");
    // Saisonwechsel: neue Saison, nichts gewertet -> Stempel "neu"
    const naechste = stempleDreiPunkte({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-2", matchdayIds: ["s2-md-1"] },
      seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(dreiPunkteFuer(naechste, "s2-md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleDreiPunkte(spielstand());
    process.env.OLY_DREI_PUNKTE = "alt";
    const mitRueckweg = stempleDreiPunkte({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(dreiPunkteFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(dreiPunkteFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt nie (Stempel gilt-nicht = alt)", () => {
    const gs = stempleDreiPunkte({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never) as never;
    expect(dreiPunkteFuer(gs, "md-1")).toBe("alt");
    expect(siegPunkteFuer(gs, "md-1", 6)).toBe(2);
  });

  it("siegPunkteFuer: 3 nur bei aktiver Regel UND 5 oder 6 Slots, sonst 2", () => {
    const gs = stempleDreiPunkte(spielstand());
    expect([2, 3, 4, null, undefined].map((k) => siegPunkteFuer(gs, "md-1", k))).toEqual([2, 2, 2, 2, 2]);
    expect([5, 6].map((k) => siegPunkteFuer(gs, "md-1", k))).toEqual([3, 3]);
    expect([istGrosseDisziplin(4), istGrosseDisziplin(5), istGrosseDisziplin(6)]).toEqual([false, true, true]);
  });

  it("teamPunkteMitDreiPunkte: nur die 2 (Sieg bzw. Pod-Platz 1) wird 3, Remis und Niederlage bleiben", () => {
    const gs = stempleDreiPunkte(spielstand());
    expect([2, 1, 0, null].map((p) => teamPunkteMitDreiPunkte(gs, "md-1", 6, p))).toEqual([3, 1, 0, null]);
    expect([2, 1, 0].map((p) => teamPunkteMitDreiPunkte(gs, "md-1", 4, p))).toEqual([2, 1, 0]);
    process.env.OLY_DREI_PUNKTE = "alt";
    const alt = stempleDreiPunkte(spielstand());
    expect(teamPunkteMitDreiPunkte(alt, "md-1", 6, 2)).toBe(2);
  });
});
