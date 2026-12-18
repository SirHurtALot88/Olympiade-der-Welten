import { describe, expect, it } from "vitest";
import {
  STAFFEL_LEITER_16,
  addierePunkte,
  bilanzNachVierteln,
  formatPunkte,
  istHalbpunktRaster,
  leiterPunkte,
  parsePunkte,
  summierePunkte,
  vergleichePunkte,
} from "@/lib/standings/punkte-format";

describe("formatPunkte", () => {
  it("zeigt ganze Zahlen ohne ,0 und halbe mit Komma", () => {
    expect(formatPunkte(4)).toBe("4");
    expect(formatPunkte(0)).toBe("0");
    expect(formatPunkte(4.5)).toBe("4,5");
    expect(formatPunkte(0.5)).toBe("0,5");
    expect(formatPunkte(23.5)).toBe("23,5");
    expect(formatPunkte(-1.5)).toBe("-1,5");
  });
  it("rundet wie die bestehenden Tabellen auf eine Stelle und kennt kein -0", () => {
    expect(formatPunkte(42.2)).toBe("42,2");
    expect(formatPunkte(0.1 + 0.2)).toBe("0,3");
    expect(formatPunkte(-0.01)).toBe("0");
  });
  it("zeigt fehlende Werte als Strich", () => {
    expect(formatPunkte(null)).toBe("–");
    expect(formatPunkte(undefined)).toBe("–");
    expect(formatPunkte(Number.NaN)).toBe("–");
  });
});

describe("parsePunkte", () => {
  it("liest Komma und Punkt, Leerraum und Minuszeichen", () => {
    expect(parsePunkte("4,5")).toBe(4.5);
    expect(parsePunkte("4.5")).toBe(4.5);
    expect(parsePunkte(" 4 ")).toBe(4);
    expect(parsePunkte("-1,5")).toBe(-1.5);
    expect(parsePunkte("\u22121,5")).toBe(-1.5);
    expect(parsePunkte("1.234,5")).toBe(1234.5);
  });
  it("gibt null bei leerem oder ungueltigem Text", () => {
    expect(parsePunkte("")).toBeNull();
    expect(parsePunkte("  ")).toBeNull();
    expect(parsePunkte("abc")).toBeNull();
    expect(parsePunkte("4,5,5")).toBeNull();
    expect(parsePunkte(null)).toBeNull();
    expect(parsePunkte(undefined)).toBeNull();
  });
  it("ist die Umkehrung von formatPunkte", () => {
    for (const p of [0, 0.5, 1, 4.5, 23.5, 100]) expect(parsePunkte(formatPunkte(p))).toBe(p);
  });
});

describe("addierePunkte, summierePunkte, vergleichePunkte", () => {
  it("addiert auf dem 0,5-Raster ohne Fliesskomma-Rauschen", () => {
    expect(addierePunkte(4.5, 3.5)).toBe(8);
    expect(addierePunkte(0.5, 0.5)).toBe(1);
    expect(addierePunkte(0.1, 0.2)).toBe(0.5);
    expect(addierePunkte(-1.5, 1.5)).toBe(0);
    expect(Object.is(addierePunkte(-0.5, 0.5), 0)).toBe(true);
  });
  it("summiert eine ganze Saison genau und ueberspringt Luecken", () => {
    expect(summierePunkte(Array.from({ length: 30 }, () => 0.5))).toBe(15);
    expect(summierePunkte([4.5, null, 3, undefined, 0.5])).toBe(8);
    expect(summierePunkte([])).toBe(0);
  });
  it("vergleicht und sortiert absteigend ohne Rundungsfehler", () => {
    expect(vergleichePunkte(4.5, 4)).toBeGreaterThan(0);
    expect(vergleichePunkte(4, 4.5)).toBeLessThan(0);
    expect(vergleichePunkte(4.5, 4.5)).toBe(0);
    expect(vergleichePunkte(0.1 + 0.2, 0.3)).toBe(0);
    const reihe = [{ p: 23 }, { p: 23.5 }, { p: 3 }, { p: 22.5 }, { p: 100 }, { p: 9.5 }];
    reihe.sort((a, b) => vergleichePunkte(b.p, a.p));
    expect(reihe.map((x) => x.p)).toEqual([100, 23.5, 23, 22.5, 9.5, 3]);
  });
  it("stellt fehlende Werte ans Ende der absteigenden Reihe", () => {
    const reihe: Array<number | null> = [2, null, 4.5, null, 0.5];
    reihe.sort((a, b) => vergleichePunkte(b, a));
    expect(reihe).toEqual([4.5, 2, 0.5, null, null]);
    expect(vergleichePunkte(null, null)).toBe(0);
  });
  it("erkennt das 0,5-Raster", () => {
    expect(istHalbpunktRaster(4.5)).toBe(true);
    expect(istHalbpunktRaster(4)).toBe(true);
    expect(istHalbpunktRaster(4.2)).toBe(false);
    expect(istHalbpunktRaster(null)).toBe(false);
  });
});

describe("leiterPunkte (Staffel, 16 Teams)", () => {
  it("entspricht der Tabelle aus dem Staffel-Doc", () => {
    const soll: Record<number, number> = {
      1: 4.5, 2: 4, 3: 3.5, 4: 3.5, 5: 3, 6: 3, 7: 2.5, 8: 2.5, 9: 2, 10: 2, 11: 1.5, 12: 1.5, 13: 1, 14: 1, 15: 0.5, 16: 0.5,
    };
    for (let platz = 1; platz <= 16; platz += 1) expect(leiterPunkte(platz, 16)).toBe(soll[platz]);
  });
  it("faellt nie unter 0,5 und nimmt nie zu", () => {
    for (let i = 1; i < STAFFEL_LEITER_16.length; i += 1) expect(STAFFEL_LEITER_16[i]).toBeLessThanOrEqual(STAFFEL_LEITER_16[i - 1]!);
    expect(Math.min(...STAFFEL_LEITER_16)).toBe(0.5);
  });
  it("hat die im Doc genannte Summe 36,5 und den Schnitt 2,28", () => {
    const summe = summierePunkte(STAFFEL_LEITER_16);
    expect(summe).toBe(36.5);
    expect(Math.round((summe / 16) * 100) / 100).toBe(2.28);
  });
  it("gibt null fuer andere Teamzahlen und ungueltige Plaetze", () => {
    expect(leiterPunkte(1, 4)).toBeNull();
    expect(leiterPunkte(1, 32)).toBeNull();
    expect(leiterPunkte(0, 16)).toBeNull();
    expect(leiterPunkte(17, 16)).toBeNull();
    expect(leiterPunkte(1.5, 16)).toBeNull();
  });
});

describe("bilanzNachVierteln (Staffel, 16 Teams)", () => {
  it("teilt die 16 Plaetze in 3P, 2P, U, N zu je vier", () => {
    const erwartet = ["3P", "3P", "3P", "3P", "2P", "2P", "2P", "2P", "U", "U", "U", "U", "N", "N", "N", "N"];
    for (let platz = 1; platz <= 16; platz += 1) expect(bilanzNachVierteln(platz, 16)).toBe(erwartet[platz - 1]);
  });
  it("gibt null fuer andere Teamzahlen und ungueltige Plaetze", () => {
    expect(bilanzNachVierteln(1, 4)).toBeNull();
    expect(bilanzNachVierteln(0, 16)).toBeNull();
    expect(bilanzNachVierteln(17, 16)).toBeNull();
  });
  it("Punkte und Bilanz passen nicht rechnerisch zusammen (Doc): 3P ist 3,5 bis 4,5 Punkte, N ist 0,5 bis 1", () => {
    const dreiP = [1, 2, 3, 4].map((p) => leiterPunkte(p, 16));
    const n = [13, 14, 15, 16].map((p) => leiterPunkte(p, 16));
    expect(Math.min(...(dreiP as number[]))).toBe(3.5);
    expect(Math.max(...(dreiP as number[]))).toBe(4.5);
    expect(Math.min(...(n as number[]))).toBe(0.5);
    expect(Math.max(...(n as number[]))).toBe(1);
  });
});

describe("Staffel mit 20 Teams (Chris, 18.12.)", () => {
  it("Leiter 5 / 4,5 / 4 / 4 / ... / 0,5 / 0,5 / 0 / 0, Schnitt wie bei 16 Teams", () => {
    const soll = [5, 4.5, 4, 4, 3.5, 3.5, 3, 3, 2.5, 2.5, 2, 2, 1.5, 1.5, 1, 1, 0.5, 0.5, 0, 0];
    soll.forEach((p, i) => expect(leiterPunkte(i + 1, 20)).toBe(p));
    expect(Math.abs(summierePunkte(soll) / 20 - summierePunkte(STAFFEL_LEITER_16) / 16)).toBeLessThan(0.01); // 2,275 gegen 2,281: beide „2,28“
    expect(leiterPunkte(21, 20)).toBeNull();
    expect(leiterPunkte(1, 18)).toBeNull();
  });
  it("Bilanz: 1-8 = 3P, 9-12 = 2P, 13-16 = U, 17-20 = N", () => {
    expect(bilanzNachVierteln(8, 20)).toBe("3P");
    expect(bilanzNachVierteln(9, 20)).toBe("2P");
    expect(bilanzNachVierteln(12, 20)).toBe("2P");
    expect(bilanzNachVierteln(13, 20)).toBe("U");
    expect(bilanzNachVierteln(16, 20)).toBe("U");
    expect(bilanzNachVierteln(17, 20)).toBe("N");
    expect(bilanzNachVierteln(21, 20)).toBeNull();
    expect(bilanzNachVierteln(1, 18)).toBeNull();
  });
});
