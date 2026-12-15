import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  spielerBeziehungenRegelAktivFuer,
  spielerBeziehungenRegelFuer,
  spielerBeziehungenRegelSchalter,
  stempleSpielerBeziehungenRegel,
} from "@/lib/resolve/spieler-beziehungen-regel";

const ENV = ["OLY_SPIELER_BEZIEHUNGEN", "NEXT_PUBLIC_OLY_SPIELER_BEZIEHUNGEN"] as const;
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

describe("spieler-beziehungen-regel: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus und die Notbremse = alt", () => {
    expect(spielerBeziehungenRegelSchalter()).toBe("neu");
    process.env.OLY_SPIELER_BEZIEHUNGEN = "alt";
    expect(spielerBeziehungenRegelSchalter()).toBe("alt");
    process.env.OLY_SPIELER_BEZIEHUNGEN = "aus-sofort";
    expect(spielerBeziehungenRegelSchalter()).toBe("alt");
    process.env.OLY_SPIELER_BEZIEHUNGEN = "irgendwas";
    expect(spielerBeziehungenRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSpielerBeziehungenRegel(spielstand());
    expect(gs.seasonState.spielerBeziehungenRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSpielerBeziehungenRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: die laufende Saison bleibt aus, erst der Saisonwechsel schaltet ein", () => {
    const gs = stempleSpielerBeziehungenRegel(spielstand(["md-1"]));
    expect(spielerBeziehungenRegelFuer(gs, "md-1")).toBe("alt");
    expect(spielerBeziehungenRegelFuer(gs, "md-3")).toBe("alt");
    const neueSaison = stempleSpielerBeziehungenRegel({
      ...gs,
      season: { id: "season-2", matchdayIds: ["s2-md-1"] },
      seasonState: { seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(spielerBeziehungenRegelAktivFuer(neueSaison, "s2-md-1")).toBe(true);
  });

  it("Rueckweg: Schalter alt wirkt, Gebuchtes bleibt; Notbremse gilt auch fuer gestempelte Spiele", () => {
    const gs = stempleSpielerBeziehungenRegel(spielstand());
    expect(spielerBeziehungenRegelAktivFuer(gs, "md-1")).toBe(true);
    process.env.OLY_SPIELER_BEZIEHUNGEN = "aus-sofort";
    expect(spielerBeziehungenRegelAktivFuer(gs, "md-1")).toBe(false);
  });
});
