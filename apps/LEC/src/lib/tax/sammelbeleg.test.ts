import { describe, expect, it } from "vitest";
import type { AufzeichnungZeile } from "./aufzeichnung25a";
import { auszahlungenAusBuchungen, baueSammelbeleg, type SbBestellung, type SbTransaktion } from "./sammelbeleg";

const zeile = (besteuerung: "differenz" | "regel", vk: number, ek: number, hinweis = ""): AufzeichnungZeile => ({
  tag: "2027-01-02", bestellung: "x", artikel: "Karte", stueck: 1, topf: besteuerung === "differenz" ? "25a" : "19", besteuerung,
  ekStueck: ek, vkStueck: vk, ek, vk, differenz: besteuerung === "differenz" ? vk - ek : null, bemessung: 0, steuer: 0, hinweis,
});
const best = (ref: string, zeilen: AufzeichnungZeile[] | null, o: Partial<SbBestellung> = {}): SbBestellung => ({
  ref, invoiceNo: `2027-${ref}`, invoiceDate: "2027-01-02", steuerTag: "2027-01-02", excluded: false, erstattung: null, zeilen, ...o,
});
// SALE: betrag nach Gebühr, brutto = betrag + gebuehr
const sale = (orderId: string, brutto: number, gebuehr: number): SbTransaktion => ({ orderId, typ: "SALE", datum: "2027-01-03T10:00:00Z", betrag: brutto - gebuehr, gebuehr });
const auszahlung = (betrag: number | null) => ({ payoutId: "P1", datum: "2027-01-05T00:00:00Z", betrag, quelle: "ebay" as const });

describe("Sammelbeleg", () => {
  it("rechnet § 25a auf den Beleg, 19 % und 2026 als Hinweis, und geht auf den Cent auf", () => {
    const t = [sale("A", 10, 1), sale("B", 20, 2), sale("C", 5, 0.5), sale("D", 8, 1), sale("E", 3, 0.3)];
    const m = new Map([
      ["A", best("A", [zeile("differenz", 10, 4)])],
      ["B", best("B", [zeile("regel", 20, 0)])],
      ["C", best("C", [zeile("differenz", 5, 1)], { invoiceDate: "2026-12-30", steuerTag: "2026-12-30" })],
      ["D", best("D", [zeile("differenz", 5, 2), zeile("regel", 3, 0)])],
    ]);
    const netto = t.reduce((s, x) => s + x.betrag, 0);
    const b = baueSammelbeleg(auszahlung(Math.round(netto * 100) / 100), t, m);
    expect(b.zeilen.map((z) => z.ref)).toEqual(["A"]);
    expect(b.summen).toMatchObject({ vk: 10, ek: 4, margeGesamt: 6, margeBrutto19: 6, ekAnteil0: 4 });
    expect(b.hinweise.map((h) => h.art).sort()).toEqual(["gemischt", "nichtInLec", "regel19", "vorjahr"]);
    expect(b.abgleich.rest).toBe(0);
    expect(b.abgleich.aufgliederungRest).toBe(0);
    expect(b.abgleich.aufgliederung.reduce((s, k) => s + k.brutto, 0)).toBeCloseTo(46, 2);
    expect(b.warnungen.some((w) => w.includes("gemischte"))).toBe(true);
  });

  it("zeigt Abweichungen statt still zu rechnen (EK fehlt, negative Marge, Betrag, Rest)", () => {
    const t = [sale("A", 10, 1), sale("B", 4, 0.4)];
    const m = new Map([
      ["A", best("A", [zeile("differenz", 9, 0, "EK fehlt, als 0 gerechnet")])],
      ["B", best("B", [zeile("differenz", 4, 9)])],
    ]);
    const b = baueSammelbeleg(auszahlung(50), t, m);
    expect(b.warnungen.join("|")).toMatch(/EK fehlt/);
    expect(b.warnungen.join("|")).toMatch(/negativer Marge/);
    expect(b.warnungen.join("|")).toMatch(/anderem Betrag/);
    expect(b.warnungen.join("|")).toMatch(/weichen um/);
    expect(b.abgleich.rest).not.toBe(0);
  });

  it("negative Gesamtdifferenz: Marge 19 % wird 0, Positionen ergeben trotzdem den Belegbetrag", () => {
    const b = baueSammelbeleg(auszahlung(null), [sale("A", 4, 0)], new Map([["A", best("A", [zeile("differenz", 4, 9)])]]));
    expect(b.summen.margeGesamt).toBe(-5);
    expect(b.summen.margeBrutto19).toBe(0);
    expect(b.summen.ekAnteil0).toBe(4);
  });

  it("Erstattungen und sonstige Buchungen gehen in die Übersicht ein", () => {
    const t: SbTransaktion[] = [sale("A", 10, 1), { orderId: "A", typ: "REFUND", datum: null, betrag: -3, gebuehr: 0 }, { orderId: null, typ: "NON_SALE_CHARGE", datum: null, betrag: -2, gebuehr: 0 }];
    const b = baueSammelbeleg(auszahlung(4), t, new Map([["A", best("A", [zeile("differenz", 10, 4)])]]));
    expect(b.abgleich).toMatchObject({ buchungenSumme: 4, erstattungen: -3, rest: 0 });
    expect(b.abgleich.sonstige).toEqual([{ typ: "NON_SALE_CHARGE", anzahl: 1, betrag: -2 }]);
    expect(b.hinweise.some((h) => h.art === "erstattet")).toBe(true);
  });

  it("leitet Auszahlungen aus Buchungen ab", () => {
    const l = auszahlungenAusBuchungen([{ payoutId: "P", datum: "2027-01-01", betrag: 5 }, { payoutId: "P", datum: "2027-01-03", betrag: 2.5 }, { payoutId: null, datum: null, betrag: 9 }]);
    expect(l).toEqual([{ payoutId: "P", datum: "2027-01-03", betrag: 7.5, quelle: "berechnet" }]);
  });
});

import { fasseMonatZusammen } from "./sammelbeleg";
describe("Monatsbeleg", () => {
  it("summiert alle Auszahlungen, Marge nie negativ, fertig erst nach Monatsende", () => {
    const b1 = baueSammelbeleg({ payoutId: "P1", datum: "2027-01-05T00:00:00Z", betrag: null, quelle: "berechnet" }, [sale("A", 10, 1)], new Map([["A", best("A", [zeile("differenz", 10, 4)])]]));
    const b2 = baueSammelbeleg({ payoutId: "P2", datum: "2027-01-20T00:00:00Z", betrag: null, quelle: "berechnet" }, [sale("B", 6, 0)], new Map([["B", best("B", [zeile("differenz", 6, 3)])]]));
    const m = fasseMonatZusammen("2027-01", [b2, b1], { anzahl: 2, brutto: 7.5 }, "2027-01-15");
    expect(m.belege.map((b) => b.auszahlung.payoutId)).toEqual(["P1", "P2"]);
    expect(m.summen).toMatchObject({ vk: 16, ek: 7, margeGesamt: 9, margeBrutto19: 9, ekAnteil0: 7 });
    expect(m.fertig).toBe(false);
    expect(m.warnungen.join("|")).toMatch(/noch nicht vorbei/);
    expect(m.warnungen.join("|")).toMatch(/warten noch/);
    expect(fasseMonatZusammen("2027-12", [], { anzahl: 0, brutto: 0 }, "2028-01-01").fertig).toBe(true);
  });
});

import { ordneAuszahlungenZu } from "./sammelbeleg";
describe("Zuordnung Auszahlung → Buchungen", () => {
  const b = (datum: string, betrag: number, orderId: string | null = "X", typ = "SALE") => ({ orderId, typ, datum, betrag, gebuehr: 0 });
  const p = (payoutId: string, datum: string, betrag: number) => ({ payoutId, datum, betrag, quelle: "ebay" as const });
  it("teilt Buchungen auf den Cent auf, trotz Übertrag vor der ersten Auszahlung", () => {
    const buchungen = [
      b("2026-12-01T10:00:00Z", 5), b("2026-12-02T10:00:00Z", 10), b("2026-12-03T10:00:00Z", 20),
      b("2026-12-04T10:00:00Z", 7), b("2026-12-05T10:00:00Z", 3.5), b("2026-12-06T10:00:00Z", 1),
      b("2026-12-06T12:00:00Z", -30, null, "WITHDRAWAL"), b("2026-12-07T10:00:00Z", 4),
    ];
    // erste Auszahlung 2026-12-04 nimmt Übertrag (5) + 10 + 20 = 35, zweite 2026-12-06 nimmt 7 + 3,5 + 1 = 11,5
    const z = ordneAuszahlungenZu([p("A", "2026-12-04T00:00:00Z", 30), p("B", "2026-12-06T12:00:00Z", 11.5)], buchungen);
    expect(z.exakt.get("B")).toBe(true);
    expect(z.je.get("B")!.map((t) => t.betrag)).toEqual([7, 3.5, 1]);
    expect(z.offen.map((t) => t.betrag)).toEqual([4]);
  });
  it("markiert nicht aufgehende Auszahlungen", () => {
    const z = ordneAuszahlungenZu([p("A", "2026-12-04T00:00:00Z", 99)], [b("2026-12-01T10:00:00Z", 5)]);
    expect(z.exakt.get("A")).toBe(false);
  });
});
