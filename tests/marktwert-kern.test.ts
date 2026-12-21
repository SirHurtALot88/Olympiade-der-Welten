import { describe, expect, it } from "vitest";
import {
  MW_ZAHLEN,
  baueLwKurve,
  gedaempft,
  leistungsFaktorFuer,
  marktLueckeFuer,
  marktTempoFuer,
  marktwertTeileFuer,
  rufFaktorFuer,
  zukunftsFaktorFuer,
} from "@/lib/marktwert/marktwert-kern";

/** Eine Welt mit 3000 Spielern: Staerke 20 bis 90, Leistungswert waechst etwa um die Haelfte je 10 Punkte (Faustregel des Konzepts, Abschnitt 3). */
const welt = Array.from({ length: 3000 }, (_, i) => {
  const staerke = 20 + (70 * i) / 2999;
  return { staerke, lw: 4 * Math.exp((Math.log(1.5) / 10) * (staerke - 20)) };
});
const lwVon = baueLwKurve(welt);

describe("Marktwert-Kern: Kurve Staerke -> Leistungswert", () => {
  it("ist monoton und geht ueber den Besten leicht weiter", () => {
    let letzter = -1;
    for (let s = 10; s <= 100; s += 0.5) {
      const w = lwVon(s);
      expect(w).toBeGreaterThanOrEqual(letzter);
      letzter = w;
    }
    expect(lwVon(95)).toBeGreaterThan(lwVon(90));
  });
  it("leere Welt liefert 0", () => expect(baueLwKurve([])(50)).toBe(0));
  it("Leere Spielerwelt (Kurve 0): Zukunft 1, der Leistungswert traegt allein, nie Marktwert 0", () => {
    const t = marktwertTeileFuer({ lw: 40, alter: 20, rating: 60, marktLuecke: 10, leistung: 0, ruf: 0.25, lwVon: baueLwKurve([]) });
    expect(t.zukunft).toBe(1);
    expect(t.ziel).toBeCloseTo(40, 10);
  });
});

describe("Marktwert-Kern: Zukunftsfaktor (Blick 3 Saisons)", () => {
  const f = (alter: number, luecke = 0, tempo = 1) => zukunftsFaktorFuer({ alter, rating: 55, marktLuecke: luecke, tempo, lwVon });
  it("Anker: 26 Jahre ohne Luecke = 1", () => expect(f(26)).toBeCloseTo(1, 10));
  it("Alter sinkt sanft und ohne Klippe, 3 Saisons statt 7 (Chris 20.12.: Veteranen kein Schnaeppchen)", () => {
    const reihe = [28, 30, 32, 34, 35, 36, 37, 38, 39, 40].map((a) => f(a));
    for (let i = 1; i < reihe.length; i++) expect(reihe[i]!).toBeLessThanOrEqual(reihe[i - 1]! + 1e-9);
    expect(f(30)).toBeGreaterThan(0.93);
    expect(f(34)).toBeGreaterThan(0.75);
    expect(f(34)).toBeLessThan(0.92);
    expect(f(37)).toBeGreaterThan(0.6);
    expect(f(37)).toBeLessThan(0.85);
    expect(f(38)).toBeGreaterThan(0.55); // kein Absturz am Karriereende
    expect(f(40)).toBeLessThan(0.7); // nur das letzte Jahr faellt staerker
  });
  it("Talente mit Luecke bekommen einen Aufschlag, der echten Tempo-Wachstum folgt (klein, kein Hype-Preis)", () => {
    expect(f(18, 20)).toBeGreaterThan(1.02);
    expect(f(18, 20)).toBeLessThan(1.15);
    expect(f(18, 20, 2)).toBeGreaterThan(f(18, 20));
    expect(f(18, 30, 2)).toBeLessThan(1.5);
    expect(f(26, 20)).toBeLessThan(1.04);
    expect(f(32, 20)).toBeLessThan(1);
  });
  it("Zukunftsgewicht 0 schaltet Alter und Potenzial ab", () => {
    expect(zukunftsFaktorFuer({ alter: 36, rating: 55, marktLuecke: 0, lwVon }, { ...MW_ZAHLEN, zukunftGewicht: 0 })).toBeCloseTo(1, 10);
  });
});

describe("Marktwert-Kern: Luecke, Schwung, Leistung, Ruf, Daempfung", () => {
  it("der Markt sieht mit 18 nur 30 % der wahren Luecke, ab 25 alles", () => {
    const klein = marktLueckeFuer({ alter: 18, wahreLuecke: 30, hype01: 0.5 });
    const gross = marktLueckeFuer({ alter: 26, wahreLuecke: 30, hype01: 0.5 });
    expect(gross).toBeCloseTo(30, 10);
    expect(klein).toBeLessThan(30);
    expect(marktLueckeFuer({ alter: 26, wahreLuecke: -5, hype01: 0 })).toBe(0);
  });
  it("Hype ist je Spieler fest und liegt zwischen 0,4 und 1,6 mal der typischen Luecke", () => {
    const lo = marktLueckeFuer({ alter: 18, wahreLuecke: 0, hype01: 0 });
    const hi = marktLueckeFuer({ alter: 18, wahreLuecke: 0, hype01: 1 });
    expect(lo).toBeCloseTo(0.7 * 15 * 0.4, 6);
    expect(hi).toBeCloseTo(0.7 * 15 * 1.6, 6);
  });
  it("Schwung: wer viel von seiner Luecke geschlossen hat, dem traut der Markt mehr Tempo zu; ohne Vorsaison 1", () => {
    expect(marktTempoFuer({ zuwachs: null, marktLuecke: 20, alter: 20 })).toBe(1);
    expect(marktTempoFuer({ zuwachs: 8, marktLuecke: 12, alter: 20 })).toBeGreaterThan(marktTempoFuer({ zuwachs: 1, marktLuecke: 12, alter: 20 }));
    expect(marktTempoFuer({ zuwachs: 5, marktLuecke: 10, alter: 30 })).toBe(1);
  });
  it("Leistung +-12 % bis +-1 (weich darueber), Ruf -5 % bis +15 % (weich darueber)", () => {
    expect(leistungsFaktorFuer(1)).toBeCloseTo(1.12, 10);
    expect(leistungsFaktorFuer(-1)).toBeCloseTo(1 / 1.12, 10);
    // weich statt Klammer: ueber +1 waechst der Faktor weiter, aber nur mit dem Logarithmus (kein Deckel)
    expect(leistungsFaktorFuer(2)).toBeGreaterThan(leistungsFaktorFuer(1));
    expect(leistungsFaktorFuer(4)).toBeGreaterThan(leistungsFaktorFuer(2));
    expect(leistungsFaktorFuer(2)).toBeCloseTo(Math.pow(1.12, 1 + Math.log(2)), 10);
    expect(rufFaktorFuer(0.25)).toBe(1);
    expect(rufFaktorFuer(1)).toBeCloseTo(1.15, 10);
    expect(rufFaktorFuer(2)).toBeGreaterThan(1.15);
    expect(rufFaktorFuer(0)).toBeCloseTo(0.95, 10);
  });
  it("Marktwert = Leistungswert mal die drei Faktoren, genau (keine Eichung)", () => {
    const e = { lw: 30, alter: 33, rating: 60, marktLuecke: 0, leistung: 0.5, ruf: 0.6, lwVon };
    const t = marktwertTeileFuer(e);
    expect(t.ziel).toBeCloseTo(30 * t.zukunft * t.leistung * t.ruf, 10);
    expect(t.zukunft).toBeLessThan(1);
  });
  it("Daempfung: 20 % der Luecke je Spieltag, nach 3 Tagen etwa die Haelfte, nach 10 etwa 90 %", () => {
    let x = 100;
    for (let i = 0; i < 3; i++) x = gedaempft(x, 200);
    expect((x - 100) / 100).toBeGreaterThan(0.48);
    expect((x - 100) / 100).toBeLessThan(0.5);
    for (let i = 3; i < 10; i++) x = gedaempft(x, 200);
    expect((x - 100) / 100).toBeGreaterThan(0.89);
    expect(gedaempft(100, 200, MW_ZAHLEN.sprung)).toBe(150);
  });
});
