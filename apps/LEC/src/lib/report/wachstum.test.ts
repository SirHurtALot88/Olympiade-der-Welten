import { describe, expect, it } from "vitest";
import { bremseEintraege, cleanHinweise, DEFAULT_HINWEISE, kursEintrag, monatsAnteil, schnellEintraege, setEintraege, terminEintraege, wachstumEintraege, type SchnellEingabe, type SetEingabe } from "./wachstum";
import { buildMorningReport, applyReportToState, cleanSettings, cleanState, EMPTY_STATE, type MorningInput } from "./morning";

const kurs = (o: Partial<{ mitte: number; saison: number }> = {}) => ({ monat: "2027-01", mitte: 1600, tief: 1400, hoch: 1900, istBisHeute: 600, saison: 0.9, ...o });

describe("Kurs aufs Jahresziel", () => {
  it("Monatsanteil folgt der Saison", () => {
    expect(monatsAnteil(24000, 0.9)).toBe(1800);
    expect(monatsAnteil(24000, 1.2)).toBe(2400);
    expect(monatsAnteil(24000, NaN)).toBe(2000);
  });
  it("meldet nur am 10. und 20.", () => {
    expect(kursEintrag(kurs(), 24000, ["2027-01-09"])).toBeNull();
    expect(kursEintrag(kurs(), 24000, ["2027-01-10"])?.key).toBe("wachstum:kurs:2027-01:10");
    expect(kursEintrag(kurs(), 24000, ["2027-01-19", "2027-01-20"])?.key).toBe("wachstum:kurs:2027-01:20");
  });
  it("unter 90 % des Monatsanteils: unter Kurs mit Lücke", () => {
    const e = kursEintrag(kurs({ mitte: 1600 }), 24000, ["2027-01-10"])!;
    expect(e.title).toContain("Januar unter Kurs");
    expect(e.title).toContain("fehlen ca. 200 €");
  });
  it("zwischen 90 und 100 %: nichts", () => {
    expect(kursEintrag(kurs({ mitte: 1700 }), 24000, ["2027-01-10"])).toBeNull();
  });
  it("über dem Monatsanteil: auf Kurs", () => {
    expect(kursEintrag(kurs({ mitte: 1900 }), 24000, ["2027-01-20"])!.title).toContain("Januar auf Kurs");
  });
});

const set = (o: Partial<SetEingabe> = {}): SetEingabe => ({ set: "ALT", tageOnline: 200, artikel: 20, umsatz: 300, umsatz4: 100, voll4: true, tageBisBezahlt: null, einsatz: 220, ...o });

describe("Set läuft gut", () => {
  const alt = [set({ set: "A", umsatz4: 100 }), set({ set: "B", umsatz4: 120 }), set({ set: "C", umsatz4: 80 })];
  it("meldet ein junges Set ab 1,5 × Median (hochgerechnet auf 4 Wochen)", () => {
    const neu = set({ set: "IMPH", tageOnline: 14, voll4: false, umsatz4: 80 }); // 160 in 4 Wochen ≥ 150
    const e = setEintraege([...alt, neu], {}, "2027-02-15");
    expect(e.map((x) => x.key)).toEqual(["wachstum:set:IMPH"]);
    expect(e[0].detail).toContain("Displays nachlegen");
  });
  it("nicht vor Tag 7 und nicht bei üblichem Tempo", () => {
    expect(setEintraege([...alt, set({ set: "N", tageOnline: 5, voll4: false, umsatz4: 200 })], {}, "2027-02-15")).toHaveLength(0);
    expect(setEintraege([...alt, set({ set: "N", tageOnline: 14, voll4: false, umsatz4: 60 })], {}, "2027-02-15")).toHaveLength(0);
  });
  it("Einsatz binnen 60 Tagen drin", () => {
    const e = setEintraege([...alt, set({ set: "MZMC", tageOnline: 40, voll4: true, tageBisBezahlt: 30 })], {}, "2027-05-01");
    expect(e[0].title).toContain("Display schon bezahlt");
  });
  it("Pause 60 Tage je Set", () => {
    const neu = set({ set: "IMPH", tageOnline: 14, voll4: false, umsatz4: 80 });
    expect(setEintraege([...alt, neu], { "wachstum:set:IMPH": "2027-02-01" }, "2027-02-15")).toHaveLength(0);
  });
});

const row = (o: Partial<SchnellEingabe> = {}): SchnellEingabe => ({ id: "a", name: "Karte", setCode: "RA05-DE001", stock: 0, tempoMonat: 3, stueck90: 9, unitProfit: 2.5, menge: 2, ...o });

describe("Schnelldreher", () => {
  it("leer, Tempo ab 2, mit Gewinn; Menge mindestens 3 bzw. zwei Monate", () => {
    const e = schnellEintraege([row()], {}, "2027-01-10");
    expect(e).toHaveLength(1);
    expect(e[0].detail).toContain("beim Nachkauf 6 Stück");
    expect(schnellEintraege([row({ tempoMonat: 1.2 })], {}, "2027-01-10")).toHaveLength(0);
    expect(schnellEintraege([row({ stock: 1 })], {}, "2027-01-10")).toHaveLength(0);
    expect(schnellEintraege([row({ unitProfit: -1 })], {}, "2027-01-10")).toHaveLength(0);
  });
  it("höchstens 3, schnellste zuerst, Pause 30 Tage", () => {
    const l = [1, 2, 3, 4].map((i) => row({ id: `a${i}`, name: `K${i}`, tempoMonat: 2 + i }));
    expect(schnellEintraege(l, {}, "2027-01-10").map((e) => e.key)).toEqual(["wachstum:schnell:a4", "wachstum:schnell:a3", "wachstum:schnell:a2"]);
    expect(schnellEintraege([row()], { "wachstum:schnell:a": "2027-01-01" }, "2027-01-10")).toHaveLength(0);
  });
});

describe("Vor Erscheinen", () => {
  const t = { id: "mzmc", name: "MZMC Maze of Machines", datum: "2027-03-18", art: "sonder" as const, status: "bestaetigt" };
  it("10 bis 7 Tage vorher, Sondersets 6 bis 8", () => {
    expect(terminEintraege([t], {}, "2027-03-07", ["2027-03-07"])).toHaveLength(0);
    const e = terminEintraege([t], {}, "2027-03-08", ["2027-03-08"]);
    expect(e[0].detail).toContain("6 bis 8 Displays");
    expect(terminEintraege([t], {}, "2027-03-12", ["2027-03-12"])).toHaveLength(0);
  });
  it("normale Sets 4, nur bestätigte Termine", () => {
    expect(terminEintraege([{ ...t, art: "core" }], {}, "2027-03-10", ["2027-03-10"])[0].detail).toContain("4 Displays");
    expect(terminEintraege([{ ...t, status: "erwartet" }], {}, "2027-03-10", ["2027-03-10"])).toHaveLength(0);
  });
});

describe("Bremse", () => {
  const st = DEFAULT_HINWEISE;
  it("Einkaufsquote über der Grenze", () => {
    const b = { jahr: 2027, gewinnErwartet: 2000, istMonate: [{ monat: "2027-01", U: 2000, WE: 1200 }, { monat: "2027-02", U: 2000, WE: 1200 }] };
    const e = bremseEintraege(b, st, {}, "2027-03-05");
    expect(e.map((x) => x.key)).toEqual(["wachstum:bremse:einkauf:2027"]);
    expect(e[0].title).toContain("60 %");
  });
  it("erwarteter Jahresgewinn unter der Grenze; Pause 14 Tage", () => {
    const b = { jahr: 2027, gewinnErwartet: -200, istMonate: [] };
    expect(bremseEintraege(b, st, {}, "2027-03-05").map((x) => x.key)).toEqual(["wachstum:bremse:gewinn:2027"]);
    expect(bremseEintraege(b, st, { "wachstum:bremse:gewinn:2027": "2027-02-25" }, "2027-03-05")).toHaveLength(0);
  });
  it("Grenze je Jahr geht vor der allgemeinen", () => {
    const st2 = cleanHinweise({ gewinnGrenze: 0, gewinnGrenzen: { "2027": 800, "20x": 5 } });
    expect(st2.gewinnGrenzen).toEqual({ "2027": 800 });
    const b = { jahr: 2027, gewinnErwartet: 500, istMonate: [] };
    expect(bremseEintraege(b, st2, {}, "2027-03-05")[0].title).toContain("Grenze 800 €");
    expect(bremseEintraege({ ...b, jahr: 2028 }, st2, {}, "2028-03-05")).toHaveLength(0);
  });
});

describe("Einstellungen und Bericht", () => {
  it("jeder Hinweis einzeln abschaltbar", () => {
    const settings = cleanHinweise({ an: { monatskurs: false } });
    expect(settings.an).toEqual({ monatskurs: false, setLaeuft: true, schnelldreher: true, vorErscheinen: true, bremse: true });
    expect(wachstumEintraege({ settings, jahresZielForecast: 24000, kurs: kurs(), shown: {}, days: ["2027-01-10"] }, "2027-01-10")).toHaveLength(0);
    expect(wachstumEintraege({ settings: DEFAULT_HINWEISE, jahresZielForecast: 24000, kurs: kurs(), shown: {}, days: ["2027-01-10"] }, "2027-01-10")).toHaveLength(1);
  });
  it("Voreinstellung: Jahresziel aus dem Forecast, alte Einstellungen ohne Hinweise bekommen sie", () => {
    expect(cleanSettings({ hour: 7 }).hinweise).toEqual(DEFAULT_HINWEISE);
    expect(cleanHinweise({ jahresZiel: "abc" }).jahresZiel).toBeNull();
    expect(cleanHinweise({ jahresZiel: 24000 }).jahresZiel).toBe(24000);
    expect(cleanHinweise({ gewinnGrenze: 500 }).gewinnGrenze).toBe(500);
    expect(wachstumEintraege({ settings: DEFAULT_HINWEISE, kurs: kurs(), shown: {}, days: ["2027-01-10"] }, "2027-01-10")).toHaveLength(0);
  });

  it("Hinweise stehen im Bericht und in der Zusammenfassung, der Merker hält die Pause", () => {
    const wachstum = wachstumEintraege({ settings: DEFAULT_HINWEISE, jahresZielForecast: 24000, kurs: kurs(), schnell: [row()], shown: {}, days: ["2027-01-10"] }, "2027-01-10");
    const input: MorningInput = { articles: [], priceMoves: [], tax: [], calendar: [], reportAt: null, state: EMPTY_STATE, wachstum };
    const rep = buildMorningReport(input, "2027-01-10");
    expect(rep.entries.filter((e) => e.kind === "wachstum")).toHaveLength(2);
    expect(rep.summary).toContain("Januar unter Kurs");
    expect(rep.summary).toContain("1 Schnelldreher leer");
    const st = applyReportToState(EMPTY_STATE, rep, "2027-01-10");
    expect(cleanState(JSON.parse(JSON.stringify(st))).hinweisShown?.["wachstum:schnell:a"]).toBe("2027-01-10");
  });
});
