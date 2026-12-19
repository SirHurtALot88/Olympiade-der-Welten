import { describe, expect, it } from "vitest";
import {
  ANSPRUCH_EHRGEIZ_SPANNE,
  RUF_MAX,
  anspruchKern,
  anspruchWort,
  fitWirkungKern,
  passungKern,
  rufTeileKern,
  rufWertKern,
  rufWort,
  type RufEingabe,
} from "@/lib/market/vereinsruf";

const spitze: RufEingabe = { ligaStufe: 1, platzAnteile: [0, 0], titel: 3, kaderRang: 1, teamAnzahl: 32, sponsorRuf: 100 };
const boden: RufEingabe = { ligaStufe: 2, platzAnteile: [1, 1], titel: 0, kaderRang: 32, teamAnzahl: 32, sponsorRuf: 0 };

describe("Vereinsruf: Teile und Summe (Konzept Abschnitt 6)", () => {
  it("Obergrenzen ergeben genau 100", () => {
    expect(Object.values(RUF_MAX).reduce((a, b) => a + b, 0)).toBe(100);
    expect(rufWertKern(rufTeileKern(spitze))).toBe(100);
  });

  it("schlechtester Fall ergibt 0", () => {
    expect(rufWertKern(rufTeileKern(boden))).toBe(0);
  });

  it("Liga 1 gibt 20, Liga 2 gibt 0, ohne Liga-Trennung neutral 10", () => {
    const liga = (ligaStufe: number | null) => rufTeileKern({ ...boden, ligaStufe })[0]!.wert;
    expect(liga(1)).toBe(20);
    expect(liga(2)).toBe(0);
    expect(liga(null)).toBe(10);
  });

  it("Platz: juengste Saison 60 %, aeltere 40 %; eine Saison voll; keine neutral", () => {
    const platz = (platzAnteile: number[]) => rufTeileKern({ ...boden, platzAnteile })[1]!.wert;
    expect(platz([0, 1])).toBe(18); // juengste Erster, davor Letzter: 30 * (1 - 0,4)
    expect(platz([1, 0])).toBe(12); // juengste Letzter, davor Erster: 30 * (1 - 0,6)
    expect(platz([0.5])).toBe(15);
    expect(platz([])).toBe(15);
  });

  it("Titel: je 5, hoechstens 15", () => {
    const titel = (n: number) => rufTeileKern({ ...boden, titel: n })[2]!.wert;
    expect([0, 1, 2, 3, 4].map(titel)).toEqual([0, 5, 10, 15, 15]);
  });

  it("Kaderstaerke: Rang 1 gibt 25, letzter Rang 0, ohne Rang neutral", () => {
    const kader = (kaderRang: number | null) => rufTeileKern({ ...boden, kaderRang })[3]!.wert;
    expect(kader(1)).toBe(25);
    expect(kader(32)).toBe(0);
    expect(kader(null)).toBe(12.5);
  });

  it("Sponsor-Ruf: Wert durch 10, ohne Wert neutral 5", () => {
    const sponsor = (sponsorRuf: number | null) => rufTeileKern({ ...boden, sponsorRuf })[4]!.wert;
    expect(sponsor(80)).toBe(8);
    expect(sponsor(null)).toBe(5);
  });

  it("Stufenwort", () => {
    expect([90, 70, 50, 35, 10].map(rufWort)).toEqual(["Weltklasse", "Spitze", "Etabliert", "Aufbau", "Klein"]);
  });
});

describe("Anspruch: Marktwert-Perzentil plus/minus 8 nach Ehrgeiz", () => {
  it("Mitte 50 aendert nichts, 100 gibt +8, 1 gibt -8", () => {
    expect(anspruchKern({ mwPerzentil: 60, ehrgeiz: 50 })).toBe(60);
    expect(anspruchKern({ mwPerzentil: 60, ehrgeiz: 100 })).toBe(60 + ANSPRUCH_EHRGEIZ_SPANNE);
    expect(anspruchKern({ mwPerzentil: 60, ehrgeiz: 1 })).toBe(52);
  });

  it("bleibt in 0 bis 100", () => {
    expect(anspruchKern({ mwPerzentil: 99, ehrgeiz: 100 })).toBe(100);
    expect(anspruchKern({ mwPerzentil: 2, ehrgeiz: 1 })).toBe(0);
  });

  it("Stufenwort", () => {
    expect([95, 70, 50, 25, 5].map(anspruchWort)).toEqual(["sehr hoch", "hoch", "mittel", "bescheiden", "kaum"]);
  });
});

describe("Fit senkt den Anspruch (20 runter, 10 rauf)", () => {
  it("Fit 20 und mehr senkt um 20, Fit 10 um 10, Fit 0 nichts", () => {
    expect(fitWirkungKern(20)).toBe(-20);
    expect(fitWirkungKern(35)).toBe(-20);
    expect(fitWirkungKern(10)).toBe(-10);
    expect(fitWirkungKern(0)).toBe(0);
  });

  it("schlechter Fit verlangt bis +10 mehr", () => {
    expect(fitWirkungKern(-5)).toBe(5);
    expect(fitWirkungKern(-10)).toBe(10);
    expect(fitWirkungKern(-40)).toBe(10);
  });

  it("ohne Fit keine Wirkung", () => {
    expect(fitWirkungKern(null)).toBe(0);
    expect(fitWirkungKern(undefined)).toBe(0);
  });

  it("Passung: Ruf gegen Anspruch plus Fit-Wirkung", () => {
    expect(passungKern({ anspruch: 70, ruf: 60, fit: null })).toMatchObject({ passt: false, luecke: -10, effektiv: 70 });
    // Mit Fit 10 sinkt der Anspruch auf 60: jetzt passt es.
    expect(passungKern({ anspruch: 70, ruf: 60, fit: 10 })).toMatchObject({ passt: true, luecke: 0, effektiv: 60, fitWirkung: -10 });
    // Schlechter Fit: 65 + 10 = 75 gegen Ruf 70.
    expect(passungKern({ anspruch: 65, ruf: 70, fit: -10 })).toMatchObject({ passt: false, effektiv: 75 });
  });
});
