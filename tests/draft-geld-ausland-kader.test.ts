/**
 * Draft-Geld (Stempel `draftGeld`) und Auslandskader je Gebiet und Liga (Stempel `auslandKader`), 21.12.:
 *  - im laufenden Startdraft wachsen die festen Einnahmen unserer Ligen um den Faktor je Liga (Basis und harte Sperre mit), danach und ohne Stempel nicht;
 *  - der Zielkader der Auslandsklubs folgt Gebiet und Liga (Kommazahl = fester Hash je Klub), der Hoechstkader ist 18; ohne Stempel unveraendert.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", async (orig) => {
  const mod = await orig<typeof import("@/lib/finance/sponsor-erwartung")>();
  return { ...mod, erwarteterSponsorFuerKaufplanung: () => 40, erwarteterSponsorFuerPlanung: () => 40 };
});

import { LOHN_GEBIET } from "@/lib/contracts/gehaltskurve";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gehaltBasisNeuFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { DRAFT_GELD } from "@/lib/resolve/draft-geld";
import { KONTINENTE, kaderMaxVon, kaderZielKlub, kaderZielVon, mitLohnKurve, type KaderKlub } from "@/lib/schatten/schatten-kern";
import { KADER_MAX_GEBIET, KADER_MAX_NEU, KADER_ZIEL_GEBIET, KADER_ZIEL_NEU } from "@/lib/schatten/schatten-parameter";

const vorher = { ...DRAFT_GELD };
afterEach(() => Object.assign(DRAFT_GELD, vorher));

function spiel(opts: { draftGeld: "neu" | "alt"; draft: "laeuft" | "fertig" | null }): GameState {
  return {
    season: { id: "season-1" },
    seasonState: {
      seasonId: "season-1",
      vorstandGehaltBasis: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      draftGeld: { seasonId: "season-1", wechsel: [{ ab: null, format: opts.draftGeld }], ...(opts.draftGeld === "neu" ? { ursprung: "neu" } : {}) },
      leagueByTeamId: { "T-1": "liga1", "T-2": "liga2" },
      ...(opts.draft ? { ligaDraft: { status: opts.draft } } : {}),
    },
    teams: [],
    players: [],
    rosters: [],
  } as unknown as GameState;
}

describe("Draft-Geld: Faktor auf die festen Einnahmen im Startdraft", () => {
  it("im Startdraft Liga 1 und Liga 2 verschieden, Basis und harte Sperre rechnen mit", () => {
    DRAFT_GELD.liga1 = 1.25;
    DRAFT_GELD.liga2 = 1.5;
    const gs = spiel({ draftGeld: "neu", draft: "laeuft" });
    const l1 = gehaltBasisNeuFuer(gs, "T-1", 0)!;
    const l2 = gehaltBasisNeuFuer(gs, "T-2", 0)!;
    expect(l1.einnahmen).toBeCloseTo(50, 6);
    expect(l1.sperre).toBeCloseTo(55, 6);
    expect(l2.einnahmen).toBeCloseTo(60, 6);
    expect(l2.basis).toBeCloseTo(60, 6);
  });

  it("nach dem Draft, ohne Draft, mit Rueckweg alt und ohne Liga: Faktor 1", () => {
    DRAFT_GELD.liga1 = 1.25;
    DRAFT_GELD.liga2 = 1.5;
    expect(gehaltBasisNeuFuer(spiel({ draftGeld: "neu", draft: "fertig" }), "T-1", 0)!.einnahmen).toBeCloseTo(40, 6);
    expect(gehaltBasisNeuFuer(spiel({ draftGeld: "neu", draft: null }), "T-2", 0)!.einnahmen).toBeCloseTo(40, 6);
    expect(gehaltBasisNeuFuer(spiel({ draftGeld: "alt", draft: "laeuft" }), "T-2", 0)!.einnahmen).toBeCloseTo(40, 6);
    expect(gehaltBasisNeuFuer(spiel({ draftGeld: "neu", draft: "laeuft" }), "unbekannt", 0)!.einnahmen).toBeCloseTo(40, 6);
  });
});

describe("Auslandskader je Gebiet und Liga", () => {
  const klub = (id: string, liga: 1 | 2): KaderKlub => ({ id, liga });
  const ids = Array.from({ length: 20 }, (_, i) => `AUR-1-${String(i + 1).padStart(2, "0")}`);

  it("das Soll des Lohn-Reglers und der Zielkader der Welt sind dieselben Zahlen", () => {
    for (const k of KONTINENTE) expect([...KADER_ZIEL_GEBIET[k]]).toEqual([...LOHN_GEBIET.soll[k]]);
  });

  it("Kommazahl: jeder Klub hat Boden oder Boden + 1, das Mittel trifft die Zahl, fester Hash", () => {
    const werte = ids.map((id) => kaderZielKlub(16.5, id));
    expect(werte.every((w) => w === 16 || w === 17)).toBe(true);
    const mittel = werte.reduce((a, b) => a + b, 0) / werte.length;
    expect(mittel).toBeGreaterThan(16.2);
    expect(mittel).toBeLessThan(16.8);
    expect(ids.map((id) => kaderZielKlub(16.5, id))).toEqual(werte);
    expect(kaderZielKlub(14, "X")).toBe(14);
  });

  it("mit Stempel: Gebiet und Liga bestimmen den Zielkader, Hoechstkader 18", () => {
    mitLohnKurve(null, () => {
      const l1 = ids.map((id) => kaderZielVon("AUR", "neu", klub(id, 1)));
      const l2 = ids.map((id) => kaderZielVon("AUR", "neu", klub(id, 2)));
      expect(l1.every((w) => w >= 16 && w <= 17)).toBe(true);
      expect(l2.every((w) => w >= 14 && w <= 15)).toBe(true);
      expect(kaderZielVon("BRU", "neu", klub("BRU-1-01", 1))).toBeGreaterThanOrEqual(12);
      expect(kaderZielVon("VES", "neu", klub("VES-2-01", 2))).toBeGreaterThanOrEqual(13);
      expect(kaderMaxVon("AUR", "neu")).toBe(KADER_MAX_GEBIET);
      expect(KADER_MAX_GEBIET).toBe(18);
    }, false, false, false, false, true);
  });

  it("ohne Stempel (und mit alter Bremse) wie vorher", () => {
    expect(kaderZielVon("AUR", "neu", klub("AUR-1-01", 1))).toBe(KADER_ZIEL_NEU.AUR);
    expect(kaderZielVon("VES", "neu")).toBe(KADER_ZIEL_NEU.VES);
    expect(kaderMaxVon("AUR", "neu")).toBe(KADER_MAX_NEU);
    mitLohnKurve(null, () => {
      expect(kaderZielVon("AUR", "alt", klub("AUR-1-01", 1))).toBe(14);
      expect(kaderMaxVon("AUR", "alt")).toBe(14);
    }, false, false, false, false, true);
  });
});
