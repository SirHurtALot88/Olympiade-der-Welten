import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { kapitaenArenaZuschlagFuer } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { kapitaenFaktorenFuer, stempleKapitaenFaktoren } from "@/lib/resolve/kapitaen-faktoren";
import { kapitaenZuschlag } from "@/lib/resolve/kapitaen-regel";

const spiel = (gebucht: string[] = []) =>
  ({
    season: { id: "s1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "s1",
      matchdayResults: gebucht.map((matchdayId) => ({ seasonId: "s1", matchdayId })),
      kapitaenRegel: { seasonId: "s1", regel: "an", verletzung: "halb" },
      formkartenStaerke: { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }] },
    },
  }) as unknown as GameState;

const buche = (gameState: GameState, disciplineId: string, matchdayId: string) =>
  kapitaenArenaZuschlagFuer({ gameState, isCaptain: true, eignung: 100, disciplineId, matchdayId });

describe("Kapitän: nachgemessene Faktoren ab dem nächsten Spieltag (28.12.)", () => {
  afterEach(() => {
    delete process.env.OLY_KAPITAEN_FAKTOREN;
  });

  it("neue Saison: ab Spieltag 1", () => {
    const g = stempleKapitaenFaktoren(spiel());
    expect(buche(g, "i-spy", "md-1")).toBe(10);
    expect(buche(g, "fechten", "md-1")).toBe(kapitaenZuschlag(100, "fechten", true));
  });

  it("laufendes Spiel: gebuchte Spieltage alt, ab dem nächsten neu", () => {
    const g = stempleKapitaenFaktoren(spiel(["md-1"]));
    expect(buche(g, "i-spy", "md-1")).toBe(20);
    expect(buche(g, "i-spy", "md-2")).toBe(10);
    expect(kapitaenFaktorenFuer(g, "md-3")).toBe("fein");
  });

  it("Rückweg OLY_KAPITAEN_FAKTOREN=alt", () => {
    process.env.OLY_KAPITAEN_FAKTOREN = "alt";
    const g = stempleKapitaenFaktoren(spiel(["md-1"]));
    expect(buche(g, "i-spy", "md-2")).toBe(20);
  });
});
