import { describe, expect, it } from "vitest";
import { DEFAULT_ADJUSTMENTS, DEFAULT_SETTINGS as DEFAULT_SETTINGS_NEU, MID_FALL, SCENARIOS, SEED_EUER } from "./defaults";
import { cleanAdjustments, cleanFactors, cleanSettings } from "./store";
import { adjusted, adjustmentEffect, budgetRows, buildModel, defaultBudget, flatFactors, freezeBudget, monthShares, totals, zahllast } from "./model";
import { buildWarnings } from "./warnings";
import { leverBench } from "./benchmarks";

/** Die Tests rechnen mit dem Plan vom 01.12. (Wachstum 9,4 %, Wareneinkauf 36 %, Gebühren 34 %); der Mid-Fall steht unten. */
const DEFAULT_SETTINGS = { ...DEFAULT_SETTINGS_NEU, g27: 9.4, qWE27: 36, qZ27: 34 };

/** Die Tests rechnen mit dem Stand vom 01.12. (vorläufiger November, Nachbuchung im Dezember); der aktuelle Stand wird unten geprüft. */
const SEED_ALT = SEED_EUER.map((e) => (e.jahr === 2026 && e.monat === 10 ? { ...e, umsatz: 2304.9, gebuehren: 833.67 } : e));
const ADJ_ALT = DEFAULT_ADJUSTMENTS.map((a) => (a.tag === "nach" ? { ...a, on: true } : a));

const model = () => buildModel(SEED_ALT, DEFAULT_SETTINGS, ADJ_ALT);

describe("Forecast-Modell", () => {
  it("Ist-Monate kommen unverändert aus der EÜR, Dezember 2026 ist Forecast", () => {
    const r = model().rows[2026];
    expect(r.slice(0, 11).every((x) => x.ist)).toBe(true);
    expect(r[11].ist).toBe(false);
    expect(r[0].E).toBeCloseTo(-511.62, 2);
    expect(r[3].E).toBeCloseTo(-569.06, 2);
  });

  it("Umsatz 2026 = Ist + Dezember + Nachbuchung (25.135 €), Jahresergebnis rechnet nach", () => {
    const t = totals(model().rows[2026]);
    expect(t.U).toBeCloseTo(22586.94 + 2000 + 548, 2);
    // Dezember: Umsatz 2.548, Waren 20 % von 2.000, Gebühren 30 % von 2.000 + 548 minus eBay-Aktion 175 (Zeile 60), Betriebskosten = Fixanteil + 10,7 % Porto/Verpackung vom Umsatz
    const dez = model().rows[2026][11];
    expect(dez.WE).toBeCloseTo(400, 2);
    expect(dez.Z).toBeCloseTo(600 + 548 - 175, 2);
    expect(dez.R).toBeCloseTo(model().baseFix + 0.107 * 2548, 2);
  });

  it("2027 und 2028 wachsen aus dem Vorjahr, mit Umsatzsteuer ab 2027", () => {
    const m = model();
    const t26 = totals(m.rows[2026]).U;
    const t27 = totals(m.rows[2027]);
    expect(t27.U).toBeCloseTo(t26 * 1.094, 0);
    expect(totals(m.rows[2028]).U).toBeCloseTo(t27.U * 1.091, 0);
    expect(totals(m.rows[2026]).Zl).toBe(0);
    expect(t27.Zl).toBeGreaterThan(0);
    expect(t27.En).toBeCloseTo(t27.E - t27.Zl, 6);
  });

  it("Anpassungen: Prozent multipliziert, absolut addiert, nur im Zeitraum und nur wenn aktiv", () => {
    const adj = [
      { on: true, t: "Umsatz", mode: "pct", v: 10, from: "2027-01", to: "2027-02", note: "" },
      { on: true, t: "Umsatz", mode: "abs", v: 100, from: "2027-02", to: "2027-02", note: "" },
      { on: false, t: "Umsatz", mode: "abs", v: 999, from: "2027-01", to: "2027-12", note: "" },
    ] as const;
    expect(adjusted([...adj], "Umsatz", 2027, 0, 1000)).toBeCloseTo(1100, 6);
    expect(adjusted([...adj], "Umsatz", 2027, 1, 1000)).toBeCloseTo(1200, 6);
    expect(adjusted([...adj], "Umsatz", 2027, 2, 1000)).toBe(1000);
    expect(adjusted([...adj], "Wareneinkauf", 2027, 0, 1000)).toBe(1000);
  });

  it("Ist-Monate bleiben bei Anpassungen gesperrt", () => {
    const adj = [{ on: true, t: "Umsatz", mode: "pct", v: 50, from: "2026-01", to: "2026-12", note: "" }] as const;
    const m = buildModel(SEED_ALT, DEFAULT_SETTINGS, [...adj]);
    expect(m.rows[2026][0].U).toBeCloseTo(1354.49, 2);
    expect(m.rows[2026][11].U).toBeCloseTo(3000, 2);
  });

  it("Wirkung der Anpassungen zeigt die Differenz zu einem Lauf ohne", () => {
    const e = adjustmentEffect(SEED_ALT, DEFAULT_SETTINGS, ADJ_ALT);
    expect(e[2026].dU).toBeCloseTo(548, 2);
    // Die nachgebuchten 548 € Umsatz tragen jetzt 10,7 % Porto/Verpackung (vorher war R fest), Umsatz und Gebühren heben sich sonst auf.
    expect(e[2026].dE).toBeCloseTo(-548 * 0.107, 2);
    expect(e[2027].dE).toBeGreaterThan(0);
  });

  it("Vorjahr 2026 ist die EÜR 2025 mit den Jahressummen", () => {
    const py = model().py[2026];
    const t = totals(py);
    expect(t.U).toBeCloseTo(24181.19, 2);
    expect(t.E).toBeCloseTo(438.03, 2);
  });

  it("Budget: Vorschlag trifft das Ziel, festgeschrieben ist der Forecast", () => {
    const m = model();
    const b = defaultBudget(m.py[2026], 25000, m.baseFix, DEFAULT_SETTINGS.qPV);
    expect(totals(budgetRows(b)).U).toBeCloseTo(25000, 2);
    const f = freezeBudget(m.rows[2026]);
    expect(totals(budgetRows(f)).U).toBeCloseTo(totals(m.rows[2026]).U, 6);
  });
});

describe("Warnungen", () => {
  const m = model();
  const b = defaultBudget(m.py[2026], 25000, m.baseFix, DEFAULT_SETTINGS.qPV);
  const w = buildWarnings(m, b, DEFAULT_SETTINGS, { vorlaeufig: ["Nov 2026"], abgeleitet: ["Dez 2025"] });

  it("zählt die Monate im Minus (Jan, Feb, Apr, Jul, Okt)", () => {
    const x = w.find((a) => a.id === "minus")!;
    expect(x.title).toBe("5 von 11 Ist-Monaten im Minus");
    expect(x.detail).toContain("Jan, Feb, Apr, Jul, Okt");
  });

  it("warnt bei knapper Luft über der Schwelle und wird rot darunter", () => {
    expect(w.find((a) => a.id === "schwelle")!.sev).toBe("warn");
    const low = buildModel(SEED_ALT, { ...DEFAULT_SETTINGS, u26: 1000 }, []);
    expect(buildWarnings(low, b, DEFAULT_SETTINGS, { vorlaeufig: [], abgeleitet: [] }).find((a) => a.id === "schwelle")!.sev).toBe("crit");
  });

  it("sortiert rot vor gelb vor blau vor grün und nennt vorläufige Monate", () => {
    const order = { crit: 0, warn: 1, info: 2, ok: 3 };
    for (let i = 1; i < w.length; i++) expect(order[w[i].sev]).toBeGreaterThanOrEqual(order[w[i - 1].sev]);
    expect(w.some((a) => a.id === "vorlaeufig")).toBe(true);
  });
});

describe("Prüfung der gespeicherten Werte", () => {
  it("cleanSettings füllt fehlende oder falsche Felder mit den Vorgaben", () => {
    const s = cleanSettings({ u26: 2500, g27: "x" });
    expect(s.u26).toBe(2500);
    expect(s.g27).toBe(DEFAULT_SETTINGS_NEU.g27);
  });
  it("cleanAdjustments lehnt falsche Posten, Monate und Arten ab", () => {
    expect(cleanAdjustments(ADJ_ALT)).toHaveLength(ADJ_ALT.length);
    expect(cleanAdjustments([{ ...ADJ_ALT[0], t: "Sonstiges" }])).toBeNull();
    expect(cleanAdjustments([{ ...ADJ_ALT[0], from: "2026-13" }])).toBeNull();
    expect(cleanAdjustments([{ ...ADJ_ALT[0], mode: "x" }])).toBeNull();
    expect(cleanAdjustments("nope")).toBeNull();
  });
});

describe("Monatsgewichtung und Glättung", () => {
  const base = [1354, 1621, 1922, 1975, 2677, 2343, 2430, 2338, 1499, 2124, 2305, 2548];
  const flat = Array(12).fill(1);

  it("die Anteile ergeben immer 1", () => {
    const f = [...flat];
    f[0] = 1.4;
    for (const gl of [0, 30, 100]) expect(monthShares(base, gl, f).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
  });

  it("Glättung 100 % verteilt alle Monate gleich, 0 % behält das Muster", () => {
    expect(monthShares(base, 100, flat).every((x) => Math.abs(x - 1 / 12) < 1e-9)).toBe(true);
    const keep = monthShares(base, 0, flat);
    expect(keep[4] / keep[0]).toBeCloseTo(base[4] / base[0], 6);
  });

  it("ein hochgezogener Monat nimmt den anderen anteilig etwas weg, die Jahressumme bleibt", () => {
    const m0 = buildModel(SEED_ALT, DEFAULT_SETTINGS, [], flatFactors());
    const f = flatFactors();
    f[2027][0] = 1.3;
    const m1 = buildModel(SEED_ALT, DEFAULT_SETTINGS, [], f);
    expect(m1.rows[2027][0].U).toBeGreaterThan(m0.rows[2027][0].U);
    expect(m1.rows[2027][5].U).toBeLessThan(m0.rows[2027][5].U);
    expect(totals(m1.rows[2027]).U).toBeCloseTo(totals(m0.rows[2027]).U, 4);
    // die anderen Monate bleiben im Verhältnis zueinander
    expect(m1.rows[2027][5].U / m1.rows[2027][6].U).toBeCloseTo(m0.rows[2027][5].U / m0.rows[2027][6].U, 6);
    // 2028 ist von der Gewichtung 2027 unabhängig
    expect(m1.rows[2028][0].U / totals(m1.rows[2028]).U).toBeCloseTo(m0.rows[2028][0].U / totals(m0.rows[2028]).U, 6);
  });

  it("Glättung hebt die schwachen ersten Monate an", () => {
    const m0 = buildModel(SEED_ALT, DEFAULT_SETTINGS, [], flatFactors());
    const m1 = buildModel(SEED_ALT, { ...DEFAULT_SETTINGS, gl27: 60 }, [], flatFactors());
    expect(m1.rows[2027][0].U).toBeGreaterThan(m0.rows[2027][0].U);
    expect(m1.rows[2027][4].U).toBeLessThan(m0.rows[2027][4].U);
  });

  it("cleanFactors verlangt zwölf Werte je Jahr im erlaubten Bereich", () => {
    expect(cleanFactors({ 2027: flat, 2028: flat })).not.toBeNull();
    expect(cleanFactors({ 2027: flat })).toBeNull();
    expect(cleanFactors({ 2027: [...flat.slice(0, 11), 9], 2028: flat })).toBeNull();
    expect(cleanFactors({ 2027: flat.slice(0, 11), 2028: flat })).toBeNull();
  });

  it("Anpassungen mit Tag bleiben beim Prüfen erhalten", () => {
    const a = cleanAdjustments(ADJ_ALT)!;
    expect(a.filter((x) => x.tag === "nach")).toHaveLength(2);
  });
});

describe("Benchmarks zu den Hebeln", () => {
  const m = model();
  const text = (key: keyof typeof DEFAULT_SETTINGS, y: 2026 | 2027 | 2028, s = DEFAULT_SETTINGS) => leverBench(m, s, key, y)!;

  it("Wareneinkauf-Quote: Vorjahr 35,8 %, 2026 bis jetzt 38,6 %, letzte 12 Monate", () => {
    const refs = Object.fromEntries(text("qWE27", 2027).refs.map((r) => [r.label, r.text]));
    expect(refs["2025"]).toBe("35,8 %");
    expect(refs["2026 bis jetzt"]).toBe("38,6 %");
    expect(refs["letzte 12 Monate"]).toBe("37,8 %");
  });

  it("Gebühren und Übrige: Vorjahr 34,0 %, letzte 12 Monate", () => {
    const refs = Object.fromEntries(text("qZ27", 2027).refs.map((r) => [r.label, r.text]));
    expect(refs["2025"]).toBe("34,0 %");
    expect(refs["letzte 12 Monate"]).toBe("35,1 %");
  });

  it("Einschätzung der Wareneinkauf-Quote: 36 % machbar, 30 % ambitioniert, 40 % vorsichtig", () => {
    expect(text("qWE27", 2027).verdict).toBe("machbar");
    expect(text("qWE27", 2027, { ...DEFAULT_SETTINGS, qWE27: 30 }).verdict).toBe("ambitioniert");
    expect(text("qWE27", 2027, { ...DEFAULT_SETTINGS, qWE27: 40 }).verdict).toBe("vorsichtig");
  });

  it("Umsatzwachstum 9,4 % ist ambitioniert gegen die letzten Jahre, 3 % machbar", () => {
    expect(text("g27", 2027).verdict).toBe("ambitioniert");
    expect(text("g27", 2027, { ...DEFAULT_SETTINGS, g27: 3 }).verdict).toBe("machbar");
    const refs = Object.fromEntries(text("g27", 2027).refs.map((r) => [r.label, r.text]));
    expect(refs["2025 gegen 2024"]).toBe("−2,1 %");
    expect(refs["2024 gegen 2023"]).toBe("+24,5 %");
  });

  it("Umsatz je Forecast-Monat: Dezember 2025 war 1.634 €", () => {
    const refs = Object.fromEntries(text("u26", 2026).refs.map((r) => [r.label, r.text]));
    expect(refs["Dezember 2025"].replace(/\s/g, " ")).toBe("1.634 €");
  });

  it("Hebel ohne Benchmark liefern null", () => {
    expect(leverBench(m, DEFAULT_SETTINGS, "vstZ", 2027)).toBeNull();
  });
});

describe("Muster bereinigen", () => {
  it("ersetzt Januar und September im Muster, Jahressumme bleibt", () => {
    const euer = SEED_ALT;
    const mit = buildModel(euer, { ...DEFAULT_SETTINGS, musterJan: 1800, musterSep: 2230 }, []);
    const ohne = buildModel(euer, { ...DEFAULT_SETTINGS, musterJan: 0, musterSep: 0 }, []);
    expect(mit.rows[2027][0].U).toBeGreaterThan(ohne.rows[2027][0].U);
    expect(mit.rows[2027][8].U).toBeGreaterThan(ohne.rows[2027][8].U);
    const aus = buildModel(euer, { ...DEFAULT_SETTINGS }, []);
    expect(aus.rows[2027].map((r) => r.U)).toEqual(ohne.rows[2027].map((r) => r.U));
    const t = (m: typeof mit) => m.rows[2027].reduce((a, r) => a + r.U, 0);
    expect(t(mit)).toBeCloseTo(t(ohne), 6);
  });
});


describe("Stand 05.12.: November echt (mit beiden Claude-Belegen 107,10 € und 125,16 € in Zeile 60), Nachbuchung schon enthalten", () => {
  it("November hat die Lexoffice-Zahlen, die Dezember-Nachbuchung ist aus", () => {
    const nov = SEED_EUER.find((e) => e.jahr === 2026 && e.monat === 10)!;
    expect(nov.umsatz).toBeCloseTo(2898.54, 2);
    expect(nov.gebuehren).toBeCloseTo(1659.57, 2);
    expect(DEFAULT_ADJUSTMENTS.filter((a) => a.tag === "nach").every((a) => !a.on)).toBe(true);
    const m = buildModel(SEED_EUER, DEFAULT_SETTINGS, DEFAULT_ADJUSTMENTS);
    expect(totals(m.rows[2026]).U).toBeCloseTo(23180.58 + 2000, 2);
  });
});

describe("Telefon ab April 2027", () => {
  it("spart 33 € je Monat: 297 € in 2027 (9 Monate), 396 € in 2028", () => {
    const tel = DEFAULT_ADJUSTMENTS.filter((a) => a.tag === "telefon");
    expect(tel).toHaveLength(1);
    const mit = buildModel(SEED_EUER, DEFAULT_SETTINGS, tel);
    const ohne = buildModel(SEED_EUER, DEFAULT_SETTINGS, []);
    expect(totals(ohne.rows[2027]).R - totals(mit.rows[2027]).R).toBeCloseTo(297, 2);
    expect(totals(ohne.rows[2028]).R - totals(mit.rows[2028]).R).toBeCloseTo(396, 2);
  });
});

describe("Benchmarks mit dem Stand 02.12. (November echt)", () => {
  it("Quoten gegen das Jahresfenster: Wareneinkauf 37,6 % / 36,9 %, Gebühren 36,8 % / 37,6 % (mit Claude-Belegen)", () => {
    const m = buildModel(SEED_EUER, DEFAULT_SETTINGS, DEFAULT_ADJUSTMENTS);
    const refs = (k: keyof typeof DEFAULT_SETTINGS) => Object.fromEntries(leverBench(m, DEFAULT_SETTINGS, k, 2027)!.refs.map((r) => [r.label, r.text]));
    expect(refs("qWE27")["2026 bis jetzt"]).toBe("37,6 %");
    expect(refs("qWE27")["letzte 12 Monate"]).toBe("36,9 %");
    expect(refs("qZ27")["2026 bis jetzt"]).toBe("36,8 %");
    expect(refs("qZ27")["letzte 12 Monate"]).toBe("37,6 %");
  });
});


describe("Mid-Fall als Vorgabe (02.12.)", () => {
  it("Vorgaben und Szenario Mid sind gleich: Wachstum 6,4 %, Wareneinkauf 37 %, Gebühren 35 %", () => {
    expect(DEFAULT_SETTINGS_NEU.g27).toBe(6.4);
    expect(DEFAULT_SETTINGS_NEU.qWE27).toBe(37);
    expect(DEFAULT_SETTINGS_NEU.qZ27).toBe(35);
    for (const [k, v] of Object.entries(MID_FALL)) expect(DEFAULT_SETTINGS_NEU[k as keyof typeof DEFAULT_SETTINGS_NEU]).toBe(v);
    for (const [k, v] of Object.entries(SCENARIOS.plan)) expect(DEFAULT_SETTINGS_NEU[k as keyof typeof DEFAULT_SETTINGS_NEU]).toBe(v);
  });

  it("Mid-Fall 2027: Umsatz 26.792 €, Ergebnis vor Umsatzsteuer 3.172 € (Porto als Quote)", () => {
    const m = buildModel(SEED_EUER, DEFAULT_SETTINGS_NEU, DEFAULT_ADJUSTMENTS);
    const t = totals(m.rows[2027]);
    expect(t.U).toBeCloseTo(26792, -1);
    // Mit Porto als Quote (Hebel 5, 05.12.): 3.172 € statt 3.333 € mit festen Betriebskosten.
    expect(t.E).toBeCloseTo(3172, -1);
  });
});

describe("Review F2/F3", () => {
  it("F3: vorläufiger laufender Monat wird auf den ganzen Monat hochgerechnet, andere Monate nicht", async () => {
    const { hochrechnen } = await import("./model");
    const e = { jahr: 2026, monat: 11, umsatz: 1000, wareneinkauf: 300, gebuehren: 200, betriebskosten: 100, status: "vorlaeufig" };
    const h = hochrechnen(e, new Date(2026, 11, 10));
    expect(h.umsatz).toBeCloseTo(3100);
    expect(h.wareneinkauf).toBeCloseTo(930);
    expect(h.betriebskosten).toBe(100);
    expect(hochrechnen({ ...e, status: "ist" }, new Date(2026, 11, 10)).umsatz).toBe(1000);
    expect(hochrechnen(e, new Date(2027, 0, 5)).umsatz).toBe(1000);
    expect(hochrechnen(e, null).umsatz).toBe(1000);
  });
  it("F2: Aktionsmonate 2027 aus dem Aktionsende", async () => {
    const { aktionMonate2027 } = await import("./store");
    expect(aktionMonate2027(null)).toBe(0);
    expect(aktionMonate2027({ rate: 0.049, fixedPerOrder: 0.1, until: null })).toBeNull();
    expect(aktionMonate2027({ rate: 0.049, fixedPerOrder: 0.1, until: "2027-03-31" })).toBe(3);
    expect(aktionMonate2027({ rate: 0.049, fixedPerOrder: 0.1, until: "2026-12-31" })).toBe(0);
  });
});

describe("Umsatzsteuer ab 2027 (19 % auf alles)", () => {
  const s = { vstWE: 50, vstZ: 85, vstR: 40, entnahme: 0 };
  it("19/119 aus dem Umsatz minus Vorsteuer je Posten nach Anteil mit Rechnung", () => {
    // 2.380 € Umsatz → 380 € USt; Vorsteuer 19/119 × (800 × 50 % + 714 × 85 % + 476 × 40 %) = 19/119 × 1.197,3
    expect(zahllast(2380, 800, 714, 476, s)).toBeCloseTo(380 - (19 / 119) * 1197.3, 6);
  });
  it("Entnahmen kosten 19 % auf den Nettowert, eine Erstattung bleibt negativ", () => {
    expect(zahllast(0, 0, 0, 0, { ...s, entnahme: 100 })).toBeCloseTo(19, 6);
    expect(zahllast(0, 1190, 0, 0, { ...s, vstWE: 100 })).toBeCloseTo(-190, 6);
  });
  it("Forecast 2027: Zahllast etwa 7 bis 9 % vom Umsatz", () => {
    const t = totals(model().rows[2027]);
    expect(t.Zl / t.U).toBeGreaterThan(0.07);
    expect(t.Zl / t.U).toBeLessThan(0.09);
  });
});

describe("Porto und Verpackung als Quote (Hebel 5)", () => {
  const S = { ...DEFAULT_SETTINGS_NEU, ...MID_FALL };
  const m = (s = S) => buildModel(SEED_EUER, s, [], flatFactors(), null);

  it("Fixanteil = Schnitt der Ist-Monate von (Betriebskosten − Quote × Umsatz), nie negativ", () => {
    const ist = SEED_EUER.filter((e) => e.jahr === 2026);
    const erwartet = ist.reduce((a, e) => a + e.betriebskosten - 0.107 * e.umsatz, 0) / ist.length;
    expect(m().baseFix).toBeCloseTo(erwartet, 6);
    expect(m({ ...S, qPV: 90 }).baseFix).toBe(0);
  });

  it("Betriebskosten wachsen mit dem Umsatz: doppelter Umsatz gibt doppelten Porto-Anteil, gleicher Fixanteil", () => {
    const a = m().rows[2027][5];
    const adj2 = [{ on: true, t: "Umsatz" as const, mode: "pct" as const, v: 100, from: "2027-06", to: "2027-06", note: "" }];
    const b = buildModel(SEED_EUER, S, adj2, flatFactors(), null).rows[2027][5];
    expect(b.U).toBeCloseTo(2 * a.U, 6);
    expect(b.PV).toBeCloseTo(2 * a.PV, 6);
    expect(b.PV).toBeCloseTo(0.107 * b.U, 6);
    const aufM = (S.auf / 12) * 1;
    expect(a.R - a.PV).toBeCloseTo(m().baseFix + aufM, 6);
    expect(b.R - b.PV).toBeCloseTo(a.R - a.PV, 6);
  });

  it("Ist-Monate bleiben die echte EÜR, ohne Porto-Aufteilung", () => {
    const r = m().rows[2026];
    for (let i = 0; i < 11; i++) {
      expect(r[i].R).toBe(SEED_EUER.find((e) => e.jahr === 2026 && e.monat === i)!.betriebskosten);
      expect(r[i].PV).toBe(0);
    }
  });

  it("Grenzmarge des Umsatzes sinkt von etwa 29 % auf etwa 18 % (+1 Pkt Wachstum 2027)", () => {
    const e = (g: number) => totals(m({ ...S, g27: 6.4 + g }).rows[2027]);
    const dE = e(1).E - e(0).E;
    const dU = e(1).U - e(0).U;
    expect((dE / dU) * 100).toBeGreaterThan(17);
    expect((dE / dU) * 100).toBeLessThan(20);
  });

  it("alte gespeicherte Stände ohne qPV laden mit 10,7 und vstPV 10", () => {
    const alt: Record<string, number> = { ...DEFAULT_SETTINGS_NEU, g27: 3 };
    delete (alt as Record<string, number | undefined>).qPV;
    delete (alt as Record<string, number | undefined>).vstPV;
    const s = cleanSettings(alt);
    expect(s.qPV).toBe(10.7);
    expect(s.vstPV).toBe(10);
    expect(s.g27).toBe(3);
  });

  it("Vorsteuer getrennt: vstR nur auf den Fixanteil, vstPV auf Porto und Verpackung", () => {
    const s = { vstWE: 0, vstZ: 0, vstR: 40, vstPV: 10, entnahme: 0 };
    // 1.000 € Betriebskosten, davon 300 € Porto/Verpackung: Vorsteuer = 19/119 × (700 × 40 % + 300 × 10 %)
    expect(zahllast(0, 0, 0, 1000, s, 300)).toBeCloseTo(-(19 / 119) * (280 + 30), 6);
    // ohne Porto-Anteil wie bisher
    expect(zahllast(0, 0, 0, 1000, s)).toBeCloseTo(-(19 / 119) * 400, 6);
    expect(zahllast(0, 0, 0, 1000, { ...s, vstPV: 40 }, 300)).toBeCloseTo(zahllast(0, 0, 0, 1000, s), 6);
  });

  it("Budget: Betriebskosten je Monat = Fixanteil + Quote × Budget-Umsatz", () => {
    const mm = m();
    const b = defaultBudget(mm.py[2026], 25000, mm.baseFix, 10.7);
    b.U.forEach((u, i) => expect(b.R[i]).toBeCloseTo(mm.baseFix + 0.107 * u, 6));
  });
});
