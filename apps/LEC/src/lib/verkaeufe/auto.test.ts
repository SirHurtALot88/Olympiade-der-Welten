import { describe, expect, it } from "vitest";
import type { EbayTransaktion, NichtVerkaufsGebuehr } from "../ebay/finances";
import { autoMonate, mitAutoWerten, rechneAutoMonat, zeitraumAusNotiz } from "./auto";
import type { VerkaufTabelle, VerkaufZeile } from "./tabelle";

// Nur erfundene Zahlen.
const tx = (typ: string, datum: string, betrag: number, gebuehr = 0): EbayTransaktion => ({ orderId: "x", typ, datum: `${datum}T10:00:00Z`, betrag, gebuehr });
const geb = (art: string, datum: string, betrag: number, notiz: string | null = null): NichtVerkaufsGebuehr => ({ datum: `${datum}T10:00:00Z`, gebuehrenart: art, betrag, notiz, angebot: null });

describe("Automatischer Eintrag", () => {
  it("Umsatz brutto = Auszahlung + Gebühr, Erstattung ab; Kosten = Provision + Anzeigen + Etiketten", () => {
    const a = rechneAutoMonat("2027-01", "2027-01-10", [tx("SALE", "2027-01-03", 90, 10), tx("REFUND", "2027-01-04", -20), tx("SHIPPING_LABEL", "2027-01-05", -4), tx("SALE", "2027-01-11", 500, 50)], [geb("AD_FEE", "2027-01-06", -6)], "t");
    expect(a.b).toBeCloseTo(80, 6);
    expect(a.c).toBeCloseTo(10 + 4 + 6, 6);
    expect(a.standBis).toBe("2027-01-10");
  });
  it("verteilt die Sammelgebühr nach Tagen ihres Zeitraums statt an einem Tag", () => {
    const sammel = geb("OTHER_FEES", "2026-12-30", -31, "2026-11-30 - 2026-12-30");
    const dez = rechneAutoMonat("2026-12", "2026-12-31", [], [sammel], "t");
    // 30 von 31 Tagen liegen im Dezember; der 31.12. ist noch nicht gebucht (Tagessatz 1 € fortgeschrieben)
    expect(dez.c).toBeCloseTo(30 + 1, 6);
    expect(dez.schaetzung).toBeCloseTo(1, 6);
    const nov = rechneAutoMonat("2026-11", "2026-11-30", [], [sammel], "t");
    expect(nov.c).toBeCloseTo(1, 6);
  });
  it("Zeitraum aus der Notiz", () => {
    expect(zeitraumAusNotiz("2026-11-30 - 2026-12-30")).toEqual({ von: "2026-11-30", bis: "2026-12-30" });
    expect(zeitraumAusNotiz("Promoted Listings")).toBeNull();
  });
  it("Monate: laufender bis gestern, in den ersten 7 Tagen auch der Vormonat", () => {
    expect(autoMonate("2027-01-20")).toEqual([{ monat: "2027-01", letzterTag: "2027-01-19" }]);
    expect(autoMonate("2027-02-03")).toEqual([{ monat: "2027-01", letzterTag: "2027-01-31" }, { monat: "2027-02", letzterTag: "2027-02-02" }]);
    expect(autoMonate("2027-02-01")).toEqual([{ monat: "2027-01", letzterTag: "2027-01-31" }]);
  });
  it("Handwerte haben Vorrang, leere Zellen bekommen den automatischen Wert", () => {
    const z = (monat: string, b: string | null, c: string | null): VerkaufZeile => ({ monat, b, c, m: null, o: null, p: null, q: null, r: null, s: "5", t: null, tage: null, marge: true });
    const t: VerkaufTabelle = { notizen: [], zeilen: [z("2026-12", "100", "20"), z("2027-01", null, "7")], bereiche: { bc: { von: "2026-12", bis: "2027-01" }, pqrsu: { von: "2026-12", bis: "2027-01" }, jk: { von: "2026-12", bis: "2027-01" } }, summeE: null };
    const auto = { "2026-12": { b: 999, c: 999, standBis: "2026-12-31", at: "t" }, "2027-01": { b: 300, c: 60, standBis: "2027-01-09", at: "t" }, "2027-02": { b: 1, c: 1, standBis: "2027-02-01", at: "t" } };
    const r = mitAutoWerten(t, auto);
    expect(r.tabelle.zeilen.map((x) => [x.monat, x.b, x.c])).toEqual([["2026-12", "100", "20"], ["2027-01", "300", "7"], ["2027-02", "1", "1"]]);
    expect(r.marken["2026-12"]).toBeUndefined();
    expect(r.marken["2027-01"]).toMatchObject({ b: true, standBis: "2027-01-09" });
    expect(r.marken["2027-01"].c).toBeUndefined();
    expect(t.zeilen[1].b).toBeNull();
  });
});
