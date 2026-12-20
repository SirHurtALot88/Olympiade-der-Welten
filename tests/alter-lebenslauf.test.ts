import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { alterVonSpieler, ergaenzeLebenslaeufe, erzeugeLebenslaeufe, lebenslaufAlter, STERN_SCHWELLE } from "@/lib/alter/lebenslauf";

const ENV = ["OLY_ALTER", "NEXT_PUBLIC_OLY_ALTER"] as const;
const gemerkt: Record<string, string | undefined> = {};

/** Spieler mit gestreuter Staerke (unter der Stern-Schwelle) und Potenzial (deterministisch ohne Zufall). */
function spieler(anzahl = 2000) {
  return Array.from({ length: anzahl }, (_, i) => {
    const rating = 25 + ((i * 37) % 40);
    // Reife (Staerke / Potenzial) gleichmaessig von 0,5 bis 1,0
    return { playerId: `p${String(i).padStart(4, "0")}`, rating, potenzial: rating / (0.5 + ((i * 17) % 100) / 200) };
  });
}

function spielstand(anzahl = 300, seasonNummer = 1) {
  const liste = spieler(anzahl);
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: `season-${seasonNummer}`, name: `Season ${seasonNummer}`, matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: `season-${seasonNummer}`, matchdayResults: [] },
    players: liste.map((s) => ({ id: s.playerId, rating: s.rating })),
    playerPotential: liste.map((s) => ({ playerId: s.playerId, hiddenPotentialScore: s.potenzial })),
  } as never as Parameters<typeof ergaenzeLebenslaeufe>[1];
}

describe("alter: Lebenslauf erzeugen", () => {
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

  it("ist deterministisch und liefert genau einen Eintrag je Spieler", () => {
    const a = erzeugeLebenslaeufe({ saveId: "s1", saisonNummer: 1, spieler: spieler() });
    const b = erzeugeLebenslaeufe({ saveId: "s1", saisonNummer: 1, spieler: [...spieler()].reverse() });
    expect(a).toHaveLength(2000);
    expect(b).toEqual(a);
    const c = erzeugeLebenslaeufe({ saveId: "anderes-spiel", saisonNummer: 1, spieler: spieler() });
    expect(c).not.toEqual(a);
  });

  it("Altersverteilung folgt dem Konzept (18-23 ~34 %, 24-29 ~35 %, 30-33 ~20 %, 34+ ~10 %)", () => {
    const l = erzeugeLebenslaeufe({ saveId: "s1", saisonNummer: 1, spieler: spieler(2984) });
    const anteil = (von: number, bis: number) => l.filter((e) => e.alterBasis >= von && e.alterBasis <= bis).length / l.length;
    expect(Math.min(...l.map((e) => e.alterBasis))).toBeGreaterThanOrEqual(18);
    expect(Math.max(...l.map((e) => e.alterBasis))).toBeLessThanOrEqual(38);
    expect(anteil(18, 23)).toBeGreaterThan(0.28);
    expect(anteil(18, 23)).toBeLessThan(0.4);
    expect(anteil(24, 29)).toBeGreaterThan(0.3);
    expect(anteil(24, 29)).toBeLessThan(0.45);
    expect(anteil(30, 33)).toBeGreaterThan(0.15);
    expect(anteil(30, 33)).toBeLessThan(0.27);
    expect(anteil(34, 40)).toBeGreaterThan(0.06);
    expect(anteil(34, 40)).toBeLessThan(0.14);
  });

  it("wer weit unter seinem Potenzial liegt, ist im Schnitt juenger", () => {
    const liste = spieler(2984).filter((s) => s.rating < STERN_SCHWELLE);
    const l = new Map(erzeugeLebenslaeufe({ saveId: "s1", saisonNummer: 1, spieler: liste }).map((e) => [e.playerId, e]));
    const lueckeGross = liste.filter((s) => s.rating / s.potenzial < 0.6).map((s) => l.get(s.playerId)!.alterBasis);
    const lueckeKlein = liste.filter((s) => s.rating / s.potenzial > 0.95).map((s) => l.get(s.playerId)!.alterBasis);
    const mittel = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(mittel(lueckeGross)).toBeLessThan(mittel(lueckeKlein) - 3);
  });

  it("Sterne (Gesamtwert 65+) sind 24 bis 31", () => {
    const l = erzeugeLebenslaeufe({ saveId: "s1", saisonNummer: 1, spieler: [{ playerId: "star", rating: 80, potenzial: 85 }, ...spieler(200)] });
    const star = l.find((e) => e.playerId === "star")!;
    expect(star.alterBasis).toBeGreaterThanOrEqual(24);
    expect(star.alterBasis).toBeLessThanOrEqual(31);
  });

  it("Verlaufstypen und Karriere: 70 % Regel, Karriereende hoechstens 40 und nach dem Alter", () => {
    const l = erzeugeLebenslaeufe({ saveId: "s1", saisonNummer: 1, spieler: spieler(2984) });
    expect(l.filter((e) => e.verlauf === "regel").length / l.length).toBeGreaterThan(0.66);
    expect(l.filter((e) => e.verlauf === "regel").length / l.length).toBeLessThan(0.74);
    for (const e of l) {
      expect(e.karriereEnde).toBeLessThanOrEqual(40);
      expect(e.karriereEnde).toBeGreaterThan(e.alterBasis);
      expect(e.abbauStart).toBeGreaterThanOrEqual(26);
      expect(e.abbauStart).toBeLessThanOrEqual(38);
      expect(e.leben).toBe(1);
    }
    expect(new Set(l.map((e) => e.entwicklung)).size).toBe(6);
  });

  it("Alter steigt mit jeder Saison um 1 (kein Fortschreiben noetig)", () => {
    const e = { alterBasis: 24, basisSaison: 2 };
    expect(lebenslaufAlter(e, 2)).toBe(24);
    expect(lebenslaufAlter(e, 3)).toBe(25);
    expect(lebenslaufAlter(e, 7)).toBe(29);
    expect(lebenslaufAlter(e, 1)).toBe(24);
  });
});

describe("alter: Spielstand und Regel", () => {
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

  it("ergaenzt jeden Spieler genau einmal und ist idempotent", () => {
    const gs = spielstand(300);
    const mit = ergaenzeLebenslaeufe("s1", gs);
    expect(mit.playerLifecycle).toHaveLength(300);
    expect(ergaenzeLebenslaeufe("s1", mit)).toBe(mit);
  });

  it("holt nur fehlende Spieler nach und laesst vorhandene unveraendert", () => {
    const gs = spielstand(300);
    const mit = ergaenzeLebenslaeufe("s1", gs);
    const vorher = mit.playerLifecycle!.find((e) => e.playerId === "p0005")!;
    const mitNeuem = { ...mit, players: [...mit.players, { id: "neu1", rating: 30 } as never] } as typeof mit;
    const danach = ergaenzeLebenslaeufe("s1", mitNeuem);
    expect(danach.playerLifecycle).toHaveLength(301);
    expect(danach.playerLifecycle!.find((e) => e.playerId === "p0005")).toBe(vorher);
  });

  it("Alter in der Anzeige: steigt beim Saisonwechsel, ist null ohne Lebenslauf", () => {
    const mit = ergaenzeLebenslaeufe("s1", spielstand(300, 1));
    const a1 = alterVonSpieler(mit, "p0010")!;
    expect(a1).toBeGreaterThanOrEqual(18);
    const naechste = { ...mit, season: { ...mit.season, id: "season-2", name: "Season 2" }, seasonState: { ...mit.seasonState, seasonId: "season-2" } } as typeof mit;
    expect(alterVonSpieler(naechste, "p0010")).toBe(a1 + 1);
    expect(alterVonSpieler(mit, "gibt-es-nicht")).toBeNull();
    expect(alterVonSpieler(spielstand(300), "p0010")).toBeNull();
  });

  it("Rueckweg OLY_ALTER=aus: keine Lebenslaeufe, kein Alter", () => {
    process.env.OLY_ALTER = "aus";
    const gs = spielstand(300);
    expect(ergaenzeLebenslaeufe("s1", gs)).toBe(gs);
    const mit = { ...gs, playerLifecycle: erzeugeLebenslaeufe({ saveId: "s1", saisonNummer: 1, spieler: spieler(300) }) } as typeof gs;
    expect(alterVonSpieler(mit, "p0010")).toBeNull();
  });
});
