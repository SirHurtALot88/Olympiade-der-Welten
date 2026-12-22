import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { archivSaisonsFuer, archivSaisonsSchalter, stempleArchivSaisons } from "@/lib/resolve/archiv-saisons";

const ENV = ["OLY_ARCHIV", "NEXT_PUBLIC_OLY_ARCHIV"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as unknown as GameState;
}

describe("archiv-saisons: Stempel und Rueckweg", () => {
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
    expect(archivSaisonsSchalter()).toBe("neu");
    process.env.OLY_ARCHIV = "alt";
    expect(archivSaisonsSchalter()).toBe("alt");
    process.env.OLY_ARCHIV = "irgendwas";
    expect(archivSaisonsSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleArchivSaisons(spielstand());
    expect(gs.seasonState.archivSaisons).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleArchivSaisons(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleArchivSaisons(spielstand(["md-1"]));
    expect(archivSaisonsFuer(gs, "md-1")).toBe("alt");
    expect(archivSaisonsFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleArchivSaisons(spielstand());
    process.env.OLY_ARCHIV = "alt";
    const mitRueckweg = stempleArchivSaisons({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as unknown as GameState);
    expect(archivSaisonsFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(archivSaisonsFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Spielmodus (reine Ablageform, nicht nur Battle)", () => {
    const gs = stempleArchivSaisons({ ...spielstand(), scenarioMeta: { gameMode: "manager" } } as unknown as GameState);
    expect(gs.seasonState.archivSaisons).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
