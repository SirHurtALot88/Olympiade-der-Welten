import { describe, expect, it } from "vitest";
import { DEFAULT_ADJUSTMENTS, DEFAULT_SETTINGS, SEED_EUER } from "./defaults";
import { cleanAdjustments, cleanSettings } from "./store";
import { adjusted, adjustmentEffect, budgetRows, buildModel, defaultBudget, freezeBudget, totals } from "./model";
import { buildWarnings } from "./warnings";

const model = () => buildModel(SEED_EUER, DEFAULT_SETTINGS, DEFAULT_ADJUSTMENTS);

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
    // Dezember: Umsatz 2.548, Waren 20 % von 2.000, Gebühren 30 % von 2.000 + 548, Fixkosten Ø 426,53 - 175
    const dez = model().rows[2026][11];
    expect(dez.WE).toBeCloseTo(400, 2);
    expect(dez.Z).toBeCloseTo(600 + 548, 2);
    expect(dez.R).toBeCloseTo(model().baseFix - 175, 2);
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
    const m = buildModel(SEED_EUER, DEFAULT_SETTINGS, [...adj]);
    expect(m.rows[2026][0].U).toBeCloseTo(1354.49, 2);
    expect(m.rows[2026][11].U).toBeCloseTo(3000, 2);
  });

  it("Wirkung der Anpassungen zeigt die Differenz zu einem Lauf ohne", () => {
    const e = adjustmentEffect(SEED_EUER, DEFAULT_SETTINGS, DEFAULT_ADJUSTMENTS);
    expect(e[2026].dU).toBeCloseTo(548, 2);
    expect(e[2026].dE).toBeCloseTo(0, 2);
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
    const b = defaultBudget(m.py[2026], 25000, m.baseFix);
    expect(totals(budgetRows(b)).U).toBeCloseTo(25000, 2);
    const f = freezeBudget(m.rows[2026]);
    expect(totals(budgetRows(f)).U).toBeCloseTo(totals(m.rows[2026]).U, 6);
  });
});

describe("Warnungen", () => {
  const m = model();
  const b = defaultBudget(m.py[2026], 25000, m.baseFix);
  const w = buildWarnings(m, b, DEFAULT_SETTINGS, { vorlaeufig: ["Nov 2026"], abgeleitet: ["Dez 2025"] });

  it("zählt die Monate im Minus (Jan, Feb, Apr, Jul, Okt)", () => {
    const x = w.find((a) => a.id === "minus")!;
    expect(x.title).toBe("5 von 11 Ist-Monaten im Minus");
    expect(x.detail).toContain("Jan, Feb, Apr, Jul, Okt");
  });

  it("warnt bei knapper Luft über der Schwelle und wird rot darunter", () => {
    expect(w.find((a) => a.id === "schwelle")!.sev).toBe("warn");
    const low = buildModel(SEED_EUER, { ...DEFAULT_SETTINGS, u26: 1000 }, []);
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
    expect(s.g27).toBe(DEFAULT_SETTINGS.g27);
  });
  it("cleanAdjustments lehnt falsche Posten, Monate und Arten ab", () => {
    expect(cleanAdjustments(DEFAULT_ADJUSTMENTS)).toHaveLength(DEFAULT_ADJUSTMENTS.length);
    expect(cleanAdjustments([{ ...DEFAULT_ADJUSTMENTS[0], t: "Sonstiges" }])).toBeNull();
    expect(cleanAdjustments([{ ...DEFAULT_ADJUSTMENTS[0], from: "2026-13" }])).toBeNull();
    expect(cleanAdjustments([{ ...DEFAULT_ADJUSTMENTS[0], mode: "x" }])).toBeNull();
    expect(cleanAdjustments("nope")).toBeNull();
  });
});
