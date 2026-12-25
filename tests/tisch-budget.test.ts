import { describe, expect, it } from "vitest";

import { tischBudget } from "@/lib/market/tisch-budget";
import type { GeldDaten, KaufPruefung } from "@/lib/market/transfermarkt-geld-freigabe";

const daten = (mehr: Partial<GeldDaten> = {}) =>
  ({
    gedeckelt: true,
    transfer: { gesamt: 60, ausgegeben: 10, frei: 50, gesperrt: 0 },
    gehalt: { gesamt: 40, ausgegeben: 26, frei: 14, gesperrt: 0 },
    gehaltsgeld: { frei: 14, ueber: 0 },
    draft: null,
    ...mehr,
  }) as GeldDaten;

const pruefung = (mehr: Partial<KaufPruefung>) =>
  ({ passt: true, art: "passt", transferNach: 40, gehaltNach: 2, fehltKasse: 0, fehltTransfer: 0, fehltGehalt: 0, ...mehr }) as KaufPruefung;

describe("Verhandlungstisch: Budget statt Kasse", () => {
  it("vorher ist das Frei der Kaufprüfung, nachher zieht auch das Handgeld ab", () => {
    const b = tischBudget(daten(), pruefung({}), { fee: 10, handgeld: 3, salary: 12, verlaengerung: false });
    expect(b.abloese).toEqual({ vorher: 50, nachher: 37, fehlt: 0, darueber: 0 });
    expect(b.gehalt).toEqual({ vorher: 14, nachher: 2, fehlt: 0, darueber: 0 });
  });

  it("zeigt bei gesperrtem Kauf denselben Fehlbetrag wie die Sperre", () => {
    const p = pruefung({ passt: false, art: "gehalt", gehaltNach: -3.9, fehltGehalt: 3.9 });
    const b = tischBudget(daten(), p, { fee: 0, handgeld: 10.8, salary: 17.9, verlaengerung: false });
    expect(b.gehalt).toEqual({ vorher: 14, nachher: 0, fehlt: 3.9, darueber: 0 });
  });

  it("Startdraft: Ablöse und Gehalt über dem Sockel zahlen aus einer Kasse", () => {
    const draft = { kasse: { frei: 30, sockel: 40, pflicht: 12 }, gehaltFrei: 5, gehaltBisher: 36 };
    const b = tischBudget(daten({ draft }), pruefung({}), { fee: 10, handgeld: 0, salary: 6, verlaengerung: false });
    expect(b.gehaltAusKasse).toBe(2);
    expect(b.abloese).toEqual({ vorher: 30, nachher: 18, fehlt: 0, darueber: 0 });
    expect(b.gehalt).toEqual({ vorher: 5, nachher: 0, fehlt: 0, darueber: 0 });
  });

  it("Startdraft: mit Wunsch des Vorstands zählt er statt des Gehaltstopfs (dieselbe Zahl wie die Spalte daneben)", () => {
    const draft = { kasse: { frei: 30, sockel: 40, pflicht: 12 }, gehaltFrei: 72.9, gehaltBisher: 36, wunsch: 70.5 };
    const b = tischBudget(daten({ draft }), pruefung({}), { fee: 10, handgeld: 0, salary: 40, verlaengerung: false });
    expect(b.gehaltsWunsch).toBe(70.5);
    expect(b.gehalt).toEqual({ vorher: 34.5, nachher: 0, fehlt: 0, darueber: 5.5 });
  });

  it("Startdraft: hält die Sperre Fixkosten zurück, steht ihr Fehlbetrag da", () => {
    const draft = { kasse: { frei: 12.94, sockel: 49, pflicht: 12 }, gehaltFrei: 51, gehaltBisher: 32 };
    const b = tischBudget(daten({ draft }), pruefung({ passt: false, art: "transfer", fehltTransfer: 0.4 }), { fee: 12.94, handgeld: 0, salary: 1.6, verlaengerung: false });
    expect(b.abloese).toMatchObject({ nachher: 0, fehlt: 0.4, darueber: 0 });
  });

  it("Verlängerung: nur die Erhöhung zählt, ohne Ablöse", () => {
    const b = tischBudget(daten(), null, { fee: 0, handgeld: 0, salary: 4, verlaengerung: true });
    expect(b.abloese).toBeNull();
    expect(b.gehalt).toEqual({ vorher: 14, nachher: 10, fehlt: 0, darueber: 0 });
  });
});
