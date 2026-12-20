import { describe, expect, it } from "vitest";
import {
  GEHALTS_MARKT,
  forderungMarktFuer,
  freiStartAufschlagFuer,
  geldSinnVon,
  halteAufschlagFuer,
  klubPrestigeFuer,
  klubReizFuer,
  lerneAmMarkt,
  schwungAufschlagFuer,
  unzufriedenMitGehalt,
  wachstumsFaktorFuer,
  wesenAufschlagFuer,
  zahlungsbereitschaftFuer,
} from "@/lib/contracts/gehalts-markt";

describe("Gehaltsmarkt, Kern", () => {
  it("Regel 1: Wesen ist neutral bei 0,5, Geldsinnige fordern mehr, Genügsame weniger, ohne harte Kappe", () => {
    expect(wesenAufschlagFuer(0.5)).toBeCloseTo(0, 10);
    expect(wesenAufschlagFuer(1)).toBeCloseTo(GEHALTS_MARKT.wesenMax, 10);
    expect(wesenAufschlagFuer(0)).toBeCloseTo(GEHALTS_MARKT.wesenMin, 10);
    expect(geldSinnVon({ LOY: 10, RAM: 90, EHR: 90 })).toBeGreaterThan(geldSinnVon({ LOY: 90, RAM: 10, EHR: 20 }));
  });

  it("Regel 1: ein reicher Klub mit wenig Prestige zahlt einem Star etwa 10 bis 20 % mehr als ein Spitzenklub", () => {
    const spitze = klubPrestigeFuer(0.9, 1, false);
    const reichZweite = klubPrestigeFuer(0.8, 1, true);
    const reizSpitze = klubReizFuer(0.95, spitze, 0.5);
    const reizZweite = klubReizFuer(0.95, reichZweite, 0.5);
    expect(reizZweite - reizSpitze).toBeGreaterThan(0.1);
    expect(reizZweite - reizSpitze).toBeLessThan(0.25);
    expect(klubReizFuer(0.2, 0.9, 0.5)).toBeLessThan(0);
  });

  it("Regel 1: ein Geldsinniger gibt weniger auf Prestige (kleinerer Reiz-Aufschlag), fordert aber überall mehr", () => {
    const g = { anspruch01: 0.95, prestige01: 0.4 };
    expect(klubReizFuer(g.anspruch01, g.prestige01, 1)).toBeLessThan(klubReizFuer(g.anspruch01, g.prestige01, 0));
    const f = (geld: number) => forderungMarktFuer({ grundgehalt: 10, geldSinn: geld, anspruch01: 0.5, prestige01: 0.5 }).forderung;
    expect(f(1)).toBeGreaterThan(f(0.5));
    expect(f(0.5)).toBeGreaterThan(f(0));
  });

  it("Regel 2: Zahlungsbereitschaft bleibt am Leistungswert, nie über dem freien Raum, steigt mit Bedarf und Kasse", () => {
    const basis = { leistungsGehalt: 10, bedarf01: 0, kasse01: 0, raum: 100 };
    expect(zahlungsbereitschaftFuer(basis)).toBeCloseTo(10, 10);
    expect(zahlungsbereitschaftFuer({ ...basis, bedarf01: 1, kasse01: 1 })).toBeCloseTo(10 * (1 + GEHALTS_MARKT.zbBedarf + GEHALTS_MARKT.zbKasse), 10);
    expect(zahlungsbereitschaftFuer({ ...basis, bedarf01: 1, raum: 7 })).toBe(7);
    expect(zahlungsbereitschaftFuer({ ...basis, raum: -3 })).toBe(0);
  });

  it("Regel 2: schwache Leistung bei hoher Forderung wird nicht geholt (Forderung über Zahlungsbereitschaft)", () => {
    const leistung = 6;
    const zb = zahlungsbereitschaftFuer({ leistungsGehalt: leistung, bedarf01: 1, kasse01: 0.5, raum: 50 });
    const forderung = forderungMarktFuer({ grundgehalt: leistung, geldSinn: 0.9, anspruch01: 0.9, prestige01: 0.4, standFaktor: 1.35 }).forderung;
    expect(forderung).toBeGreaterThan(zb);
  });

  it("Regel 3: Lernen senkt weich, nie unter die Untergrenze und nie unter die beste wirkliche Zahlungsbereitschaft, steigt nie", () => {
    let f = 1.35;
    const folge = [f];
    for (let i = 0; i < 4; i++) folge.push((f = lerneAmMarkt(f, 1.1)));
    expect(folge[1]!).toBeLessThan(folge[0]!);
    for (let i = 1; i < folge.length; i++) expect(folge[i]!).toBeLessThanOrEqual(folge[i - 1]!);
    expect(folge[4]!).toBeGreaterThanOrEqual(1.1);
    // Niemand zahlt: er verramscht sich nicht, die Untergrenze hält
    let g = 1.3;
    for (let i = 0; i < 30; i++) g = lerneAmMarkt(g, null);
    expect(g).toBeGreaterThanOrEqual(GEHALTS_MARKT.untergrenze - 1e-9);
    expect(g).toBeLessThan(GEHALTS_MARKT.untergrenze + 0.01);
    // schon unter dem Ziel: unverändert
    expect(lerneAmMarkt(0.95, 1.2)).toBe(0.95);
  });

  it("Ablösefrei: gute Freie holen einen Teil über Gehalt zurück, mäßig und nach Marktwert gestaffelt", () => {
    expect(freiStartAufschlagFuer(10, 0.5)).toBeLessThan(freiStartAufschlagFuer(70, 0.5));
    expect(freiStartAufschlagFuer(70, 1)).toBeLessThan(0.3);
  });

  it("Regel 4: Schwung steigt mit dem Zuwachs und dem Wachstumsfaktor (Wunder, Blitz, große Lücke), mit Deckel", () => {
    expect(schwungAufschlagFuer(2)).toBe(0);
    expect(schwungAufschlagFuer(8)).toBeCloseTo(0.075, 10);
    expect(schwungAufschlagFuer(8, wachstumsFaktorFuer("wunder", 30))).toBeGreaterThan(schwungAufschlagFuer(8, wachstumsFaktorFuer("langsam", 5)));
    expect(schwungAufschlagFuer(60, 1.5)).toBe(GEHALTS_MARKT.schwungMax);
    const mit = forderungMarktFuer({ grundgehalt: 10, geldSinn: 0.5, anspruch01: 0.5, prestige01: 0.5, ratingZuwachs: 10 }).forderung;
    expect(mit).toBeGreaterThan(10);
  });

  it("Regel 4: unzufrieden, wenn der Vertrag deutlich unter der heutigen Forderung liegt; Geldsinnige früher", () => {
    expect(unzufriedenMitGehalt(10, 10, 0.5).unzufrieden).toBe(false);
    expect(unzufriedenMitGehalt(7, 10, 0.5).unzufrieden).toBe(true);
    expect(unzufriedenMitGehalt(8.6, 10, 0).unzufrieden).toBe(false);
    expect(unzufriedenMitGehalt(8.6, 10, 1).unzufrieden).toBe(true);
    expect(unzufriedenMitGehalt(5, 0, 0.5).unzufrieden).toBe(false);
  });

  it("Haltewert: wächst weich mit dem Marktwert bis halteMax und hebt die Zahlungsbereitschaft für den eigenen Spieler", () => {
    expect(halteAufschlagFuer(10)).toBe(0);
    expect(halteAufschlagFuer(40)).toBeGreaterThan(halteAufschlagFuer(25));
    expect(halteAufschlagFuer(60)).toBeCloseTo(GEHALTS_MARKT.halteMax, 10);
    expect(halteAufschlagFuer(200)).toBeCloseTo(GEHALTS_MARKT.halteMax, 10);
    const basis = { leistungsGehalt: 10, bedarf01: 0, kasse01: 0, raum: 100 };
    expect(zahlungsbereitschaftFuer({ ...basis, halte: 0.4 })).toBeGreaterThan(zahlungsbereitschaftFuer(basis));
  });
});
