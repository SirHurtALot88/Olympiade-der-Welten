import { describe, expect, it } from "vitest";
import {
  KB_EIFER_ALLEIN,
  KB_EIFER_WETTSTREIT,
  KbBudget,
  kbDeckelFaktor,
  kbGebot,
  kbSchritt,
  kbWettstreit,
  kbWissensgrad,
  kbZahlungsbereitschaft,
} from "@/lib/ai/kaeufer-gebot-kern";

// Nutzen fällt linear mit dem Preis: 10 − 0,2 × Preis; Stopp 0 => Zahlungsbereitschaft bei 50.
const nutzen = (preis: number) => 10 - 0.2 * preis;

describe("Käufer-Bewertung KB1a, Kern", () => {
  it("Deckel nach Stufe: 2,5 / 1,8 / 1,5", () => {
    expect([9, 7].map(kbDeckelFaktor)).toEqual([2.5, 2.5]);
    expect([6, 3].map(kbDeckelFaktor)).toEqual([1.8, 1.8]);
    expect([2, 1].map(kbDeckelFaktor)).toEqual([1.5, 1.5]);
  });

  it("Zahlungsbereitschaft: Preis, bei dem der Nutzen gerade so groß ist wie Nichtstun", () => {
    const zb = kbZahlungsbereitschaft(nutzen, 0, 36, 200);
    expect(zb).not.toBeNull();
    expect(Math.abs(zb! - 50)).toBeLessThan(0.01);
  });

  it("Zahlungsbereitschaft wird vom Deckel und vom Budget begrenzt", () => {
    expect(kbZahlungsbereitschaft(nutzen, 0, 36, 44)).toBe(44);
  });

  it("keine Zahlungsbereitschaft, wenn schon der Richtpreis verliert oder nicht zahlbar ist", () => {
    expect(kbZahlungsbereitschaft(nutzen, 0, 60, 200)).toBeNull();
    expect(kbZahlungsbereitschaft(nutzen, 0, 36, 30)).toBeNull();
    expect(kbZahlungsbereitschaft(nutzen, 0, 0, 30)).toBeNull();
  });

  it("Gebot: Richtpreis + Eifer × (ZB − Richtpreis), Beispiel aus Konzept 8c (36 C, ZB 70 C, allein: 47,9 C)", () => {
    expect(kbGebot(36, 70, KB_EIFER_ALLEIN, 1)).toBeCloseTo(47.9, 2);
  });

  it("Wissensgrad 0: höchstens der Richtpreis", () => {
    expect(kbGebot(36, 70, KB_EIFER_ALLEIN, 0)).toBe(36);
    expect(kbGebot(36, 70, KB_EIFER_ALLEIN, 0.5)).toBeCloseTo(41.95, 2);
  });

  it("Gebot nie über der ZB und nie unter dem Richtpreis", () => {
    expect(kbGebot(36, 30, KB_EIFER_WETTSTREIT, 1)).toBe(36);
    expect(kbGebot(36, 70, 5, 1)).toBe(70);
  });

  it("allein: Eifer 0,35, kein Mitbieter", () => {
    const e = kbWettstreit(36, 40, [{ teamId: "a", zb: 70, wissensgrad: 1 }])!;
    expect(e.gebot).toBeCloseTo(47.9, 2);
    expect(e.mitbieter).toBe(0);
    expect(e.zweitesGebot).toBeNull();
  });

  it("Wettstreit: die höhere ZB gewinnt, zahlt sein Gebot und nie über der eigenen ZB", () => {
    const e = kbWettstreit(36, 40, [
      { teamId: "a", zb: 70, wissensgrad: 1 },
      { teamId: "b", zb: 60, wissensgrad: 1 },
    ])!;
    expect(e.sieger.teamId).toBe("a");
    expect(e.gebot).toBeGreaterThan(e.zweitesGebot!);
    expect(e.gebot).toBeLessThanOrEqual(70);
    expect(e.zweitesGebot!).toBeLessThanOrEqual(60);
    expect(e.mitbieter).toBe(1);
  });

  it("Nachbieten in Schritten von 5 % des Marktwerts: bei dicht beieinanderliegender ZB liegt der Sieger höchstens einen Schritt vorn", () => {
    const e = kbWettstreit(36, 40, [
      { teamId: "a", zb: 70, wissensgrad: 1 },
      { teamId: "b", zb: 69, wissensgrad: 1 },
    ])!;
    expect(e.runden).toBeGreaterThan(0);
    expect(e.gebot - e.zweitesGebot!).toBeLessThanOrEqual(kbSchritt(40) + 1e-9);
    expect(e.gebot).toBeGreaterThan(63.2);
  });

  it("Wettstreit ist reproduzierbar und unabhängig von der Reihenfolge der Bieter", () => {
    const a = { teamId: "a", zb: 55, wissensgrad: 1 };
    const b = { teamId: "b", zb: 55, wissensgrad: 1 };
    const e1 = kbWettstreit(36, 40, [a, b])!;
    const e2 = kbWettstreit(36, 40, [b, a])!;
    expect(e1.sieger.teamId).toBe("a");
    expect(e2.sieger.teamId).toBe("a");
    expect(e1.gebot).toBe(e2.gebot);
  });

  it("Budget-Reservierung: was im Gebot steckt, ist ausgegeben", () => {
    const b = new KbBudget(60);
    expect(b.reserviere(40)).toBe(true);
    expect(b.rest).toBe(20);
    expect(b.reserviere(25)).toBe(false);
    expect(b.reserviere(20)).toBe(true);
    expect(b.rest).toBe(0);
  });
});

describe("Wissensgrad", () => {
  it("Grundwissen 0,4, plus 0,12 je Stufe, höchstens 1", () => {
    expect([0, 1, 3, 5].map(kbWissensgrad)).toEqual([0.4, 0.52, 0.76, 1]);
    expect(kbWissensgrad(9)).toBe(1);
  });
});

describe("Käufer-Bewertung KB1a, Abschluss", () => {
  it("Gebote nur nach dem mittleren und dem letzten Spieltag", async () => {
    const { kaeuferGeboteFensterNach } = await import("@/lib/ai/kaeufer-gebot");
    expect([10, 20].every((n) => kaeuferGeboteFensterNach(n, 20))).toBe(true);
    expect([1, 9, 11, 19].some((n) => kaeuferGeboteFensterNach(n, 20))).toBe(false);
  });

  it("Rückweg alt: der Abschluss lässt den Spielstand unverändert (dieselbe Referenz); Standard ist seit 19.12. neu", async () => {
    const { aktualisiereKaeuferGebote } = await import("@/lib/ai/kaeufer-gebot");
    const gs = { season: { id: "s1", matchdayIds: ["m1"] }, seasonState: { seasonId: "s1", matchdayResults: [] }, teams: [], rosters: [], players: [] } as never;
    const vorher = process.env.OLY_KAEUFER_GEBOT;
    process.env.OLY_KAEUFER_GEBOT = "alt";
    try {
      expect(aktualisiereKaeuferGebote(gs)).toBe(gs);
    } finally {
      if (vorher === undefined) delete process.env.OLY_KAEUFER_GEBOT;
      else process.env.OLY_KAEUFER_GEBOT = vorher;
    }
  });

  it("der Wissensgrad begrenzt auch das Nachbieten: ohne Kenntnis nie über dem Richtpreis", () => {
    const e = kbWettstreit(36, 40, [
      { teamId: "a", zb: 70, wissensgrad: 0 },
      { teamId: "b", zb: 60, wissensgrad: 0 },
    ])!;
    expect(e.gebot).toBe(36);
    expect(e.zweitesGebot).toBe(36);
  });
});
