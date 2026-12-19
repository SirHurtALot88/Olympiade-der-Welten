import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  HANDGELD_ANTEIL,
  berechneHandgeld,
  handgeldHoverText,
  handgeldKlasseFuer,
  handgeldProJahrAusEintrag,
  wunschlaufzeitNachStaerke,
} from "@/lib/contracts/handgeld";
import { handgeldBuchung, handgeldFuerKauf } from "@/lib/contracts/handgeld-spielstand";
import { laufzeitFensterFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import { stempleHandgeldRegel } from "@/lib/resolve/handgeld-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { getTeamNegotiatedSalaryTotal } from "@/lib/sponsor/sponsor-team-salary-display";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";

describe("handgeld: Rechnung", () => {
  it("Klassen nach Perzentil mit den Schwellen der Marktklassen", () => {
    expect(handgeldKlasseFuer(0.99)).toBe("superstar");
    expect(handgeldKlasseFuer(0.97)).toBe("superstar");
    expect(handgeldKlasseFuer(0.9)).toBe("star");
    expect(handgeldKlasseFuer(0.7)).toBe("core");
    expect(handgeldKlasseFuer(0.5)).toBe("darunter");
    expect(handgeldKlasseFuer(Number.NaN)).toBe("darunter");
  });

  it("Stufen 0/20/40/60 % des Jahresgehalts, einmalig, ueber die Laufzeit verteilt", () => {
    expect(HANDGELD_ANTEIL).toEqual({ superstar: 0.6, star: 0.4, core: 0.2, darunter: 0 });
    const star = berechneHandgeld({ perzentil: 0.9, jahresgehalt: 25, laufzeit: 5 });
    expect(star.betrag).toBe(10);
    expect(star.proJahr).toBe(2);
    expect(berechneHandgeld({ perzentil: 0.99, jahresgehalt: 25, laufzeit: 3 }).betrag).toBe(15);
    expect(berechneHandgeld({ perzentil: 0.7, jahresgehalt: 25, laufzeit: 1 })).toMatchObject({ betrag: 5, proJahr: 5 });
    expect(berechneHandgeld({ perzentil: 0.3, jahresgehalt: 25, laufzeit: 3 }).betrag).toBe(0);
    expect(berechneHandgeld({ perzentil: 0.9, jahresgehalt: null, laufzeit: 3 }).betrag).toBe(0);
  });

  it("Handgeld in Gehalt zu verschieben spart der Apron nichts: Betrag ÷ Laufzeit je Saison, Summe ueber die Laufzeit gleich", () => {
    const h = berechneHandgeld({ perzentil: 0.9, jahresgehalt: 20, laufzeit: 4 });
    expect(h.proJahr * h.laufzeit).toBeCloseTo(h.betrag, 6);
    expect(handgeldProJahrAusEintrag({ handgeld: { betrag: h.betrag, proJahr: h.proJahr, laufzeit: 4 } })).toBe(h.proJahr);
    expect(handgeldProJahrAusEintrag({})).toBe(0);
    expect(handgeldProJahrAusEintrag(null)).toBe(0);
  });

  it("Hover nennt Klasse, Anteil und Apron-Wirkung; ohne Handgeld ein Satz", () => {
    expect(handgeldHoverText(berechneHandgeld({ perzentil: 0.9, jahresgehalt: 20, laufzeit: 4 }))).toMatch(/40 %.*Star.*4 Saisons/);
    expect(handgeldHoverText(berechneHandgeld({ perzentil: 0.2, jahresgehalt: 20, laufzeit: 4 }))).toMatch(/kein Handgeld/);
  });

  it("Buchung nur bei Betrag groesser 0", () => {
    expect(handgeldBuchung(null)).toBeNull();
    expect(handgeldBuchung(berechneHandgeld({ perzentil: 0.2, jahresgehalt: 20, laufzeit: 4 }))).toBeNull();
    expect(handgeldBuchung(berechneHandgeld({ perzentil: 0.9, jahresgehalt: 20, laufzeit: 4 }))).toEqual({ betrag: 8, proJahr: 2, laufzeit: 4 });
  });
});

describe("handgeld: Wunschlaufzeit je Staerke", () => {
  const profil = (ideal: number, min: number, max: number) => ({ idealLength: ideal, preferredMinLength: min, preferredMaxLength: max });
  it("Stars und Superstars wollen 3 bis 5 Saisons", () => {
    expect(wunschlaufzeitNachStaerke(profil(1, 1, 2), 0.99)).toEqual(profil(3, 3, 5));
    expect(wunschlaufzeitNachStaerke(profil(2, 2, 4), 0.9)).toEqual(profil(3, 3, 5));
    expect(wunschlaufzeitNachStaerke(profil(5, 3, 5), 0.9)).toEqual(profil(5, 3, 5));
  });
  it("Core behaelt sein Profil", () => {
    expect(wunschlaufzeitNachStaerke(profil(4, 3, 5), 0.7)).toEqual(profil(4, 3, 5));
  });
  it("Rotationsspieler wollen kurz (Wunsch hoechstens 2, Hoechstlaufzeit hoechstens 3)", () => {
    expect(wunschlaufzeitNachStaerke(profil(5, 3, 5), 0.2)).toEqual(profil(2, 2, 3));
    expect(wunschlaufzeitNachStaerke(profil(1, 1, 2), 0.2)).toEqual(profil(1, 1, 2));
  });
});

const ENV = ["OLY_HANDGELD", "NEXT_PUBLIC_OLY_HANDGELD", "OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG", "OLY_LAUFZEIT_FORDERUNG", "NEXT_PUBLIC_OLY_LAUFZEIT_FORDERUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spieler(i: number) {
  return { id: `p${i}`, name: `Spieler ${i}`, marketValue: i + 1, salary: (i + 1) * 0.3, traitsPositive: [], traitsNegative: [], className: "Warlord", race: "Mensch" };
}

function spielstand() {
  const players = Array.from({ length: 100 }, (_, i) => spieler(i));
  const rosters = players.slice(0, 80).map((p, i) => ({
    id: `r${i}`, teamId: i % 2 ? "t1" : "t2", playerId: p.id, contractLength: 3, salary: 5, upkeep: 5, joinedSeasonId: "season-1",
    negotiatedAnnualSalary: 5,
    ...(i === 1 ? { handgeld: { betrag: 6, proJahr: 2, laufzeit: 3 } } : {}),
  }));
  return stempleVerhandlungRegel(stempleHandgeldRegel({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    players,
    rosters,
    teams: [{ teamId: "t1", cash: 100 }, { teamId: "t2", cash: 100 }],
    transferHistory: [],
  } as never)) as never;
}

describe("handgeld: am Spielstand", () => {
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

  it("Rueckweg alt: kein Handgeld, kein Eingriff in die Wunschlaufzeit", () => {
    process.env.OLY_HANDGELD = "alt";
    const gs = spielstand();
    expect(handgeldFuerKauf(gs, (gs as { players: never[] }).players[99], { jahresgehalt: 20, laufzeit: 3 })).toBeNull();
  });

  it("mit beiden Schaltern neu: der Star zahlt Handgeld, der Ersatz nicht", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_HANDGELD = "neu";
    const gs = spielstand();
    const ps = (gs as { players: never[] }).players;
    const star = handgeldFuerKauf(gs, ps[99], { jahresgehalt: 20, laufzeit: 4 });
    expect(star?.klasse).toBe("superstar");
    expect(star?.betrag).toBe(12);
    expect(star?.proJahr).toBe(3);
    expect(handgeldFuerKauf(gs, ps[2], { jahresgehalt: 4, laufzeit: 2 })?.betrag).toBe(0);
  });

  it("Apron-Basis zaehlt Handgeld ueber die Laufzeit verteilt dazu", () => {
    const gs = spielstand();
    // 40 Eintraege je Team a 5, ein Eintrag mit proJahr 2
    expect(getTeamNegotiatedSalaryTotal(gs, "t1")).toBe(40 * 5 + 2);
    expect(getTeamNegotiatedSalaryTotal(gs, "t2")).toBe(40 * 5);
  });

  it("Wunschlaufzeit je Staerke wirkt im Fenster der Forderung, nur mit Regel", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_HANDGELD = "neu";
    const gs = spielstand();
    const ps = (gs as { players: never[] }).players;
    const mit = laufzeitFensterFuer(gs as never, ps[99]);
    if (mit) {
      expect(mit.wunsch).toBeGreaterThanOrEqual(3);
      expect(mit.mindest).toBeGreaterThanOrEqual(2);
    }
  });

  it("Kontoauszug und GuV: Handgeld ist eine eigene Zeile zusaetzlich zur Ablöse", () => {
    const gs = spielstand() as unknown as { transferHistory: unknown[]; teams: Array<{ teamId: string; cash: number }> };
    gs.transferHistory = [
      { id: "h1", playerId: "p99", seasonId: "season-1", matchdayId: "md-1", phase: "x", source: "manual_transfermarkt_buy", seasonLabel: "S1", transferType: "buy", fromTeamId: null, toTeamId: "t1", fee: 50, salary: 20, handgeld: 12, marketValue: 100, remainingContractLength: 4, happenedAt: "2026-01-01T00:00:00Z" },
    ];
    const auszug = buildKontoauszuege(gs as never).get("t1");
    const kauf = auszug?.zeilen.filter((z) => z.art === "transfer_kauf" || z.art === "kaderaufbau").reduce((s, z) => s + z.betrag, 0);
    const hg = auszug?.zeilen.filter((z) => z.art === "handgeld").reduce((s, z) => s + z.betrag, 0);
    expect(kauf).toBe(-50);
    expect(hg).toBe(-12);
  });
});
