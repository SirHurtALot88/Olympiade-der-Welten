import { describe, expect, it } from "vitest";
import {
  alterVerlaufsTeil,
  baueGehaltsLeiter,
  egoAufschlagFuer,
  forderungFuerTeam,
  gehaltsLeiterWert,
  gehaltsLueckeFuer,
  istEgoTyp,
  marktgehaltFuer,
  stolzFuer,
  type GehaltsLeiter,
} from "@/lib/contracts/gehalts-lage";

/** Kuenstliche Liste: Marktwert 10..100, Gehalt = 0,3 x Marktwert, damit die Leiter ohne Daten pruefbar ist. */
function pool(n = 1000) {
  return Array.from({ length: n }, (_, i) => {
    const marktwert = 10 + (90 * i) / (n - 1);
    return { marktwert, gehalt: 0.3 * marktwert };
  });
}

/** Feste Leiter nur fuer die Forderungs-Beispiele (die Zahlen stammen aus Konzept Abschnitt 5). */
const FEST: GehaltsLeiter = {
  norm: 1,
  stuetzen: [
    { marktwert: 17, gehalt: 4.6 },
    { marktwert: 35, gehalt: 9.8 },
    { marktwert: 62, gehalt: 18.7 },
    { marktwert: 92, gehalt: 27.9 },
  ],
};

describe("Gehaltsleiter", () => {
  it("steigt mit dem Marktwert, nie fallend, und haelt die Summe", () => {
    const daten = pool();
    const leiter = baueGehaltsLeiter(daten);
    let vorher = 0;
    for (const s of leiter.stuetzen) {
      expect(s.gehalt).toBeGreaterThanOrEqual(vorher);
      vorher = s.gehalt;
    }
    const summeAlt = daten.reduce((s, x) => s + x.gehalt, 0);
    const summeNeu = daten.reduce((s, x) => s + gehaltsLeiterWert(leiter, x.marktwert), 0);
    // Geeicht auf die Summe (hier ueber die ganze Liste): bis auf Rundung gleich.
    expect(Math.abs(summeNeu / summeAlt - 1)).toBeLessThan(0.001);
    // Gehalt / Marktwert steigt mit der Staerke (Gehaltskurve L1 steckt drin).
    expect(gehaltsLeiterWert(leiter, 95) / 95).toBeGreaterThan(gehaltsLeiterWert(leiter, 15) / 15);
  });

  it("Eichung ueber die Spieler unter Vertrag trifft deren Summe, auch wenn sie guenstiger sind als ihre Nachbarn", () => {
    const daten = pool();
    // Die obere Haelfte steht unter Vertrag, aber mit 20 % Abschlag auf das Basisgehalt (Teams greifen zu Schnaeppchen).
    const unter = daten.slice(500).map((x) => ({ marktwert: x.marktwert, gehalt: x.gehalt * 0.8 }));
    const leiter = baueGehaltsLeiter(daten, unter);
    const soll = unter.reduce((s, x) => s + x.gehalt, 0);
    const ist = unter.reduce((s, x) => s + gehaltsLeiterWert(leiter, x.marktwert), 0);
    expect(Math.abs(ist / soll - 1)).toBeLessThan(0.001);
  });

  it("ohne Daten: 0, ohne Marktwert: 0", () => {
    expect(gehaltsLeiterWert(baueGehaltsLeiter([]), 40)).toBe(0);
    expect(gehaltsLeiterWert(baueGehaltsLeiter(pool()), Number.NaN)).toBe(0);
  });

  it("ueber der letzten und unter der ersten Stuetze wird fortgesetzt, ohne Sprung", () => {
    expect(gehaltsLeiterWert(FEST, 100)).toBeGreaterThan(gehaltsLeiterWert(FEST, 92));
    expect(gehaltsLeiterWert(FEST, 5)).toBeLessThan(gehaltsLeiterWert(FEST, 17));
    expect(gehaltsLeiterWert(FEST, 5)).toBeGreaterThan(0);
  });
});

describe("Marktgehalt", () => {
  it("Leistung und Verlauf bleiben im Rahmen", () => {
    const hoch = marktgehaltFuer(FEST, { marktwert: 62, leistungsFaktor: 1.65, marktwertVorsaison: 10, alter: 18 });
    expect(hoch.leistung).toBeCloseTo(1.15, 5);
    expect(hoch.verlauf).toBeCloseTo(1.15, 5);
    const tief = marktgehaltFuer(FEST, { marktwert: 62, leistungsFaktor: 0.65, marktwertVorsaison: 200, alter: 40, letzteSaison: true });
    expect(tief.leistung).toBeCloseTo(0.9125, 5);
    expect(tief.verlauf).toBeCloseTo(0.85, 5);
  });

  it("ohne Vorsaison, Alter und Leistung ist der Marktwert die einzige Zutat", () => {
    const m = marktgehaltFuer(FEST, { marktwert: 35 });
    expect(m.marktgehalt).toBeCloseTo(9.8, 5);
    expect(m.leistung).toBe(1);
    expect(m.verlauf).toBe(1);
  });

  it("Alters-Teil nach Konzept", () => {
    expect(alterVerlaufsTeil(20)).toBe(0.05);
    expect(alterVerlaufsTeil(23)).toBe(0.03);
    expect(alterVerlaufsTeil(26)).toBe(0);
    expect(alterVerlaufsTeil(30)).toBe(-0.02);
    expect(alterVerlaufsTeil(33)).toBe(-0.08);
    expect(alterVerlaufsTeil(41)).toBe(-0.1);
    expect(alterVerlaufsTeil(28, true)).toBe(-0.15);
    expect(alterVerlaufsTeil(null)).toBe(0);
  });
});

describe("Persoenlichkeit in Gehaltsbegriffen", () => {
  it("Ego-Typ: Rampenlicht hoch und Teamgeist niedrig; Stolz 0,8 / 0,4 / 0,6", () => {
    expect(istEgoTyp({ RAM: 70, TEA: 30 })).toBe(true);
    expect(istEgoTyp({ RAM: 70, TEA: 60 })).toBe(false);
    expect(stolzFuer({ RAM: 70, TEA: 30 })).toBe(0.8);
    expect(stolzFuer({ LOY: 75 })).toBe(0.4);
    expect(stolzFuer({ LOY: 75, EHR: 70 })).toBe(0.6);
    expect(stolzFuer({ EHR: 30 })).toBe(0.4);
    expect(stolzFuer({})).toBe(0.6);
  });

  it("Ego-Aufschlag nur bei Ehrgeiz UND Rampenlicht, voll bei 80", () => {
    expect(egoAufschlagFuer({ EHR: 80, RAM: 80 })).toBeCloseTo(0.15, 5);
    expect(egoAufschlagFuer({ EHR: 80, RAM: 50 })).toBe(0);
    expect(egoAufschlagFuer({ EHR: 70, RAM: 70 })).toBeCloseTo(0.075, 5);
  });
});

describe("Forderung: die fuenf Beispiele des Konzepts (Abschnitt 5)", () => {
  it("1. Junger Aufsteiger: Marktgehalt 13,8, Forderung etwa 15,6, Luecke dringend", () => {
    const f = forderungFuerTeam({
      marktgehalt: 13.8,
      marktwert: 39,
      altesGehalt: 5.0,
      persoenlichkeit: { EHR: 75, RAM: 62, TEA: 55, LOY: 50 },
      alter: 20,
      team: { rufAbstand: -0.1, spielzeitRang: 2, eigenerVerein: true },
      interessenten: 2,
    });
    expect(f.forderung).toBeGreaterThan(14.5);
    expect(f.forderung).toBeLessThan(16.5);
    expect(gehaltsLueckeFuer(f.forderung, 5.0, { EHR: 75, RAM: 62, TEA: 55 }).stufe).toBe("dringend");
  });

  it("2. Altstar beim Spitzenteam: von 27 auf etwa 18,9, echter Verzicht rund 16 %", () => {
    const eingabe = {
      marktgehalt: 15.6,
      marktwert: 62,
      altesGehalt: 27,
      persoenlichkeit: { EHR: 70, LOY: 75, RAM: 50, TEA: 55 },
      alter: 33,
      marktwertBestwert3: 95,
      team: { rufAbstand: 0.4, spielzeitRang: 5, eigenerVerein: true, saisonsImVerein: 4 },
    };
    const f = forderungFuerTeam(eingabe);
    expect(f.forderung).toBeGreaterThan(18.3);
    expect(f.forderung).toBeLessThan(19.5);
    const namen = f.zeilen.map((z) => z.schluessel);
    expect(namen).toEqual(expect.arrayContaining(["besitzstand", "rufSpielzeit", "titelhunger", "treue"]));
    // Verzicht gegen die Forderung ohne Reiz (Besitzstand allein = 22,4): etwa 16 %.
    const ohneReiz = 15.6 + 0.6 * (27 - 15.6);
    expect(1 - f.forderung / ohneReiz).toBeGreaterThan(0.1);
    expect(1 - f.forderung / ohneReiz).toBeLessThan(0.22);
  });

  it("2b. Derselbe Spieler als Ego-Typ: kein Rabatt, Stolz 0,8, etwa 24,7", () => {
    const f = forderungFuerTeam({
      marktgehalt: 15.6,
      marktwert: 62,
      altesGehalt: 27,
      persoenlichkeit: { EHR: 50, LOY: 75, RAM: 70, TEA: 30 },
      marktwertBestwert3: 95,
      team: { rufAbstand: 0.4, spielzeitRang: 5, eigenerVerein: true, saisonsImVerein: 4 },
    });
    expect(f.egoTyp).toBe(true);
    expect(f.forderung).toBeGreaterThan(24.3);
    expect(f.forderung).toBeLessThan(25.1);
    expect(f.zeilen.map((z) => z.schluessel)).not.toContain("titelhunger");
    expect(f.zeilen.map((z) => z.schluessel)).not.toContain("treue");
  });

  it("2c. Noch starker Altstar (Marktwert nur 95 auf 88): kein Titelhunger-Rabatt", () => {
    const f = forderungFuerTeam({
      marktgehalt: 24,
      marktwert: 88,
      altesGehalt: 27,
      persoenlichkeit: { EHR: 70, LOY: 50 },
      marktwertBestwert3: 95,
      team: { rufAbstand: 0.4, spielzeitRang: 1 },
    });
    expect(f.zeilen.map((z) => z.schluessel)).not.toContain("titelhunger");
  });

  it("3. Teurer Ladenhueter: Rahmen 1,6 am Start, nach Runde 7 das Marktgehalt, danach bis zum Boden", () => {
    const basis = { marktgehalt: 8.1, marktwert: 38, altesGehalt: 22, persoenlichkeit: { EHR: 50 }, team: { rufAbstand: 0, spielzeitRang: 6 } };
    const start = forderungFuerTeam({ ...basis, marktRundenOhneAngebot: 0 });
    expect(start.forderung).toBeCloseTo(8.1 * 1.6, 5);
    expect(start.rahmen).toBe("max");
    expect(forderungFuerTeam({ ...basis, marktRundenOhneAngebot: 7 }).forderung).toBeCloseTo(8.1, 1);
    expect(forderungFuerTeam({ ...basis, marktRundenOhneAngebot: 10 }).forderung).toBeCloseTo(7.4, 1);
    expect(forderungFuerTeam({ ...basis, marktRundenOhneAngebot: 20 }).forderung).toBeGreaterThanOrEqual(8.1 * 0.6 - 1e-9);
    expect(forderungFuerTeam({ ...basis, marktRundenOhneAngebot: 20 }).forderung).toBeLessThan(5.1);
    expect(forderungFuerTeam({ ...basis, marktRundenOhneAngebot: 60 }).forderung).toBeCloseTo(8.1 * 0.6, 5);
  });

  it("4. Normaler Stammspieler: bleibt nahe am Marktgehalt", () => {
    const f = forderungFuerTeam({
      marktgehalt: 9.9,
      marktwert: 35,
      altesGehalt: 9.5,
      persoenlichkeit: {},
      team: { rufAbstand: 0.05, spielzeitRang: 3, eigenerVerein: true, saisonsImVerein: 2 },
    });
    expect(f.forderung).toBeGreaterThan(9.3);
    expect(f.forderung).toBeLessThan(10.2);
  });

  it("5. Unzufriedener Star im zu kleinen Team: Schmerzensgeld, Ego und Interessenten, etwa 32", () => {
    const f = forderungFuerTeam({
      marktgehalt: 24.5,
      marktwert: 70,
      altesGehalt: 14,
      persoenlichkeit: { EHR: 80, RAM: 75, TEA: 50 },
      alter: 25,
      team: { rufAbstand: -0.6, spielzeitRang: 1, eigenerVerein: true, unzufrieden: true },
      interessenten: 2,
    });
    expect(f.zeilen.map((z) => z.schluessel)).toContain("schmerzensgeld");
    expect(f.forderung).toBeGreaterThan(30);
    expect(f.forderung).toBeLessThan(34.5);
    expect(gehaltsLueckeFuer(f.forderung, 14, { EHR: 80, RAM: 75, TEA: 50 }).stufe).toBe("dringend");
  });
});

describe("Forderung: Regeln", () => {
  const ruhig = { marktgehalt: 10, marktwert: 40, persoenlichkeit: { EHR: 70, LOY: 80 }, team: { rufAbstand: 0.5, spielzeitRang: 1, eigenerVerein: true, saisonsImVerein: 5 } };

  it("Rabatte zusammen hoechstens 20 %", () => {
    const f = forderungFuerTeam({ ...ruhig, altesGehalt: null, marktwertBestwert3: 100, alter: 22 });
    expect(f.zeilen.filter((z) => z.anteil < 0).reduce((s, z) => s + z.anteil, 0)).toBeGreaterThanOrEqual(-20.1);
  });

  it("Rahmen 0,55 bis 1,60 des Marktgehalts", () => {
    const sehrTeuer = forderungFuerTeam({ ...ruhig, team: { rufAbstand: -1 }, interessenten: 9, persoenlichkeit: { EHR: 90, RAM: 90 } });
    expect(sehrTeuer.forderung).toBeLessThanOrEqual(16.0001);
    const sehrBillig = forderungFuerTeam({ ...ruhig, marktRundenOhneAngebot: 40 });
    expect(sehrBillig.forderung).toBeGreaterThanOrEqual(5.5);
  });

  it("Einsatzzeit: nur wer spielen will, nur mit Stammplatz, bis -10 %, gemessen am Rang im staerksten Team", () => {
    const basis = { marktgehalt: 10, marktwert: 40, team: { rufAbstand: 0, spielzeitRang: 2, referenzRang: 12 } };
    const will = forderungFuerTeam({ ...basis, persoenlichkeit: { EHR: 75 } });
    expect(will.zeilen.find((z) => z.schluessel === "einsatzzeit")?.anteil).toBe(-10);
    expect(will.forderung).toBeCloseTo(9, 5);
    // gleicher Rang im staerksten Team: kein Vorteil, kein Rabatt
    expect(forderungFuerTeam({ ...basis, team: { ...basis.team, referenzRang: 2 }, persoenlichkeit: { EHR: 75 } }).zeilen.map((z) => z.schluessel)).not.toContain("einsatzzeit");
    // nur Bank im kleinen Team (Platz 8): kein Rabatt
    expect(forderungFuerTeam({ ...basis, team: { ...basis.team, spielzeitRang: 8 }, persoenlichkeit: { EHR: 75 } }).zeilen.map((z) => z.schluessel)).not.toContain("einsatzzeit");
    // will nicht spielen (Ehrgeiz niedrig) und Ego-Typ: kein Einsatzzeit-Rabatt
    expect(forderungFuerTeam({ ...basis, persoenlichkeit: { EHR: 40 } }).zeilen.map((z) => z.schluessel)).not.toContain("einsatzzeit");
    expect(forderungFuerTeam({ ...basis, persoenlichkeit: { EHR: 75, RAM: 70, TEA: 30 } }).zeilen.map((z) => z.schluessel)).not.toContain("einsatzzeit");
  });

  it("zu kleines Team schlaegt nur halb so stark auf wie ein Team ueber dem Anspruch Rabatt gibt", () => {
    const basis = { marktgehalt: 10, marktwert: 40, persoenlichkeit: {} };
    const gross = forderungFuerTeam({ ...basis, team: { rufAbstand: 0.6 } });
    const klein = forderungFuerTeam({ ...basis, team: { rufAbstand: -0.6 } });
    expect(10 - gross.forderung).toBeCloseTo(2 * (klein.forderung - 10), 5);
    expect(klein.zeilen.map((z) => z.schluessel)).not.toContain("schmerzensgeld");
  });

  it("Ego und Interessenten zusammen hoechstens +30 %", () => {
    const f = forderungFuerTeam({ marktgehalt: 10, marktwert: 40, persoenlichkeit: { EHR: 90, RAM: 90 }, team: { rufAbstand: 0 }, interessenten: 3 });
    const summe = f.zeilen.filter((z) => z.schluessel === "interessenten" || z.schluessel === "ego").reduce((s, z) => s + z.anteil, 0);
    expect(summe).toBeLessThanOrEqual(30.1);
  });

  it("ein echtes Gegenangebot darf ueber den Rahmen", () => {
    const f = forderungFuerTeam({ ...ruhig, gegenangebot: 20 });
    expect(f.forderung).toBe(20);
    expect(f.gegenangebotUebernommen).toBe(true);
  });

  it("Besitzstand unter 5 % rechnet mit, bekommt aber keine eigene Zeile", () => {
    const klein = forderungFuerTeam({ marktgehalt: 10, marktwert: 40, altesGehalt: 10.5, persoenlichkeit: {}, team: { rufAbstand: 0 } });
    expect(klein.forderung).toBeCloseTo(10.3, 5);
    expect(klein.zeilen.map((z) => z.schluessel)).not.toContain("besitzstand");
    const gross = forderungFuerTeam({ marktgehalt: 10, marktwert: 40, altesGehalt: 12, persoenlichkeit: {}, team: { rufAbstand: 0 } });
    expect(gross.zeilen.map((z) => z.schluessel)).toContain("besitzstand");
  });

  it("bezahltes Restgehalt halbiert den Stolz", () => {
    const a = forderungFuerTeam({ marktgehalt: 10, marktwert: 40, altesGehalt: 20, persoenlichkeit: {}, team: { rufAbstand: 0 } });
    const b = forderungFuerTeam({ marktgehalt: 10, marktwert: 40, altesGehalt: 20, persoenlichkeit: {}, team: { rufAbstand: 0 }, restgehaltBezahlt: true });
    expect(a.forderung).toBeCloseTo(16, 5);
    expect(b.forderung).toBeCloseTo(13, 5);
  });

  it("Gehaltsluecke: Stufen und verschobene Schwellen", () => {
    expect(gehaltsLueckeFuer(9, 10, {}).stufe).toBe("gutBezahlt");
    expect(gehaltsLueckeFuer(10, 10, {}).stufe).toBe("zufrieden");
    expect(gehaltsLueckeFuer(13, 10, {}).stufe).toBe("unterbezahlt");
    expect(gehaltsLueckeFuer(16, 10, {}).stufe).toBe("nachverhandeln");
    expect(gehaltsLueckeFuer(21, 10, {}).stufe).toBe("dringend");
    // loyal: 1,3 ist noch zufrieden (Schwelle 1,40), ego: 1,15 schon unterbezahlt (Schwelle 1,10)
    expect(gehaltsLueckeFuer(13, 10, { LOY: 80 }).stufe).toBe("zufrieden");
    expect(gehaltsLueckeFuer(11.5, 10, { RAM: 70, TEA: 30 }).stufe).toBe("unterbezahlt");
  });
});
