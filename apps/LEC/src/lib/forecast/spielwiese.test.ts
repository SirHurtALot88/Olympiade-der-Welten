/** Alle Zahlen hier sind erfunden. */
import { describe, expect, it } from "vitest";
import { STANDARD_UST_REGEL } from "../tax/zahlung";
import { DEFAULT_SETTINGS } from "./defaults";
import { buildModel, totals, type Adjustment, type EuerMonat } from "./model";
import {
  aufwandJeMonat,
  baueGrundlage,
  einkaufBudget,
  leeresSzenario,
  liesSpeicher,
  MONATE,
  pruefeAnschaffung,
  rechneSzenario,
  setzeEingriff,
  uebernahme,
  umsatzVerteilung,
  vergleichVorherNachher,
  vorsteuerVon,
  wirkungZelle,
  type Anschaffung,
} from "./spielwiese";

const euer: EuerMonat[] = Array.from({ length: 12 }, (_, m) => ({ jahr: 2026, monat: m, umsatz: 1000, wareneinkauf: 300, gebuehren: 300, betriebskosten: 200, status: "ist" }));
const settings = { ...DEFAULT_SETTINGS };
const adj: Adjustment[] = [{ on: true, tag: "einkauf", t: "Wareneinkauf", mode: "pct", v: -3, from: "2027-01", to: "2028-12", note: "" }];
const faktoren = { 2027: Array(12).fill(1), 2028: Array(12).fill(1) };
const now = new Date("2027-01-15T12:00:00Z");
const model = buildModel(euer, settings, adj, faktoren, now);
const g = baueGrundlage({ rows: model.rows, settings, ustRegel: STANDARD_UST_REGEL, heuteMonat: "2027-01" });
const leer = rechneSzenario(g, leeresSzenario());
const anschaffung = (a: Partial<Anschaffung>): Anschaffung => ({ id: "a", name: "Test", brutto: 595, monat: "2027-03", anteil: 100, art: "computer", jahre: 3, ...a });
const summe = (r: Record<string, number>, jahr: string) => Object.entries(r).filter(([m]) => m.startsWith(jahr)).reduce((a, [, v]) => a + v, 0);

describe("Standard, Eingriff und Zurücksetzen", () => {
  it("ohne Eingriff ist die Spielwiese das Modell", () => {
    expect(leer.jahre[2027].gewinn).toBeCloseTo(totals(model.rows[2027]).En, 6);
    expect(leer.jahre[2027].umsatz).toBeCloseTo(totals(model.rows[2027]).U, 6);
    expect(leer.jahre[2027].vorsichtig).toBeLessThan(leer.jahre[2027].gewinn);
    expect(leer.jahre[2027].gut).toBeGreaterThan(leer.jahre[2027].gewinn);
  });

  it("Displays und Nachkauf zusammen sind der Wareneinkauf des Modells", () => {
    const s = g.monate.slice(0, 12).reduce((a, m) => a + m.nachkauf + m.ygo + m.pm, 0);
    expect(s).toBeCloseTo(totals(model.rows[2027]).WE, 6);
    expect(g.monate[1].pm).toBe(120);
    expect(g.monate[3].pm).toBe(0);
  });

  it("Wert ersetzt, plus kommt dazu, zurück stellt her", () => {
    const std = leer.monate[4].std.nachkauf;
    expect(rechneSzenario(g, setzeEingriff(leeresSzenario(), "nachkauf", "2027-05", { art: "wert", v: 10 })).monate[4].wert.nachkauf).toBe(10);
    const plus = setzeEingriff(leeresSzenario(), "nachkauf", "2027-05", { art: "plus", v: 100 });
    expect(rechneSzenario(g, plus).monate[4].wert.nachkauf).toBeCloseTo(std + 100, 6);
    const zurueck = setzeEingriff(plus, "nachkauf", "2027-05", null);
    expect(rechneSzenario(g, zurueck).jahre[2027].gewinn).toBeCloseTo(leer.jahre[2027].gewinn, 6);
  });

  it("Umsatz-Eingriff zieht Nachkauf, Gebühren und Porto nach; Wirkung je Zelle stimmt", () => {
    const sz = setzeEingriff(leeresSzenario(), "umsatz", "2027-05", { art: "plus", v: 100 });
    const m = rechneSzenario(g, sz).monate[4];
    expect(m.dU).toBeCloseTo(100, 6);
    expect(m.dWE).toBeCloseTo(settings.qWE27, 6);
    expect(m.dZ).toBeCloseTo(settings.qZ27, 6);
    expect(m.dR).toBeCloseTo(settings.qPV, 6);
    expect(wirkungZelle(g, sz, "umsatz", "2027-05")[2027]).toBeGreaterThan(0);
  });
});

describe("Zusätzliche Displays", () => {
  const dazu = { id: "d", monat: "2027-06", art: "core" as const, betrag: 100 };
  const r = rechneSzenario(g, { ...leeresSzenario(), dazu: [dazu] });

  it("kosten im Kaufmonat und verkaufen sich nach der Kurve", () => {
    expect(r.monate[5].dWE).toBeCloseTo(100, 6);
    expect(r.monate[5].zusatz).toBe(0);
    expect(r.monate.slice(6, 9).reduce((a, m) => a + m.zusatz, 0)).toBeCloseTo(20, 6);
    expect(r.monate.slice(6, 12).reduce((a, m) => a + m.zusatz, 0)).toBeCloseTo(55, 6);
    expect(r.monate.reduce((a, m) => a + m.zusatz, 0)).toBeCloseTo(100, 6);
  });

  it("der Überhang zählt ins Folgejahr", () => {
    const v = umsatzVerteilung(dazu, 1);
    expect(v.y2027).toBeCloseTo(55, 6);
    expect(v.y2028).toBeCloseTo(45, 6);
    expect(r.jahre[2028].umsatz - leer.jahre[2028].umsatz).toBeCloseTo(45, 6);
    expect(umsatzVerteilung({ ...dazu, monat: "2028-06" }, 1).spaeter).toBeCloseTo(45, 6);
  });
});

describe("Anschaffungen", () => {
  it("Computer: ganzer Nettobetrag im Kaufjahr, Privatanteil zählt nicht", () => {
    expect(aufwandJeMonat(anschaffung({}))).toEqual({ "2027-03": 500 });
    expect(aufwandJeMonat(anschaffung({ anteil: 60 }))["2027-03"]).toBeCloseTo(300, 6);
    expect(vorsteuerVon(anschaffung({ anteil: 60 }))).toBeCloseTo(57, 6);
    expect(vorsteuerVon(anschaffung({ anteil: 5 }))).toBe(0);
  });

  it("GWG und Sammelposten haben Grenzen", () => {
    expect(pruefeAnschaffung(anschaffung({ art: "gwg", brutto: 952 }))).toBeNull();
    expect(pruefeAnschaffung(anschaffung({ art: "gwg", brutto: 960 }))).not.toBeNull();
    expect(pruefeAnschaffung(anschaffung({ art: "sammelposten", brutto: 119 }))).not.toBeNull();
    expect(aufwandJeMonat(anschaffung({ art: "gwg", brutto: 960 }))).toEqual({});
  });

  it("Sammelposten: je ein Fünftel", () => {
    const r = aufwandJeMonat(anschaffung({ art: "sammelposten" }));
    expect(summe(r, "2027")).toBeCloseTo(100, 6);
    expect(summe(r, "2028")).toBeCloseTo(100, 6);
  });

  it("AfA: monatsgenau ab dem Kaufmonat", () => {
    const r = aufwandJeMonat(anschaffung({ art: "afa", jahre: 5, monat: "2027-10" }));
    expect(summe(r, "2027")).toBeCloseTo((500 / 60) * 3, 6);
    expect(summe(r, "2028")).toBeCloseTo(100, 6);
  });

  it("Vorsteuer ist gewinnneutral und kommt im Folgemonat zurück", () => {
    const r = rechneSzenario(g, { ...leeresSzenario(), anschaffungen: [anschaffung({})] });
    expect(r.jahre[2027].gewinn - leer.jahre[2027].gewinn).toBeCloseTo(-500, 6);
    expect(r.monate[2].kasse - leer.monate[2].kasse).toBeCloseTo(-595, 6);
    expect(r.monate[3].kasse - leer.monate[3].kasse).toBeCloseTo(95, 6);
  });
});

describe("Budget des Monats", () => {
  const gewinn = leer.jahre[2027].gewinn;

  it("grün mit Luft, gelb wenn aufgebraucht, rot unter der Grenze", () => {
    const gruen = einkaufBudget(g, leer, gewinn - 1200, 0);
    expect(gruen.status).toBe("gruen");
    expect(gruen.luft).toBeCloseTo(1200 / (1 - 19 / 119) / 12, 6);
    expect(gruen.frei).toBeCloseTo(gruen.geplant + gruen.luft, 6);
    const gelb = einkaufBudget(g, leer, gewinn - 1200, 100000);
    expect(gelb).toMatchObject({ status: "gelb", frei: 0 });
    expect(einkaufBudget(g, leer, gewinn + 1, 0)).toMatchObject({ status: "rot", frei: 0 });
  });
});

describe("Übernahme in den Forecast", () => {
  const sz = setzeEingriff(setzeEingriff(leeresSzenario(), "umsatz", "2027-04", { art: "plus", v: 500 }), "fix", "2027-06", { art: "plus", v: 50 });
  const erg = rechneSzenario(g, { ...sz, dazu: [{ id: "d", monat: "2027-08", art: "sonder", betrag: 200 }] });
  const e = { euer, settings, adjustments: adj, faktoren, now };
  const neu = uebernahme(e, g, erg);

  it("das Modell trifft danach Umsatz und Kosten der Spielwiese", () => {
    const m = buildModel(euer, settings, neu, faktoren, now);
    for (const i of MONATE.keys()) {
      const r = m.rows[i < 12 ? 2027 : 2028][i % 12];
      expect(r.U).toBeCloseTo(g.monate[i].U + erg.monate[i].dU, 0);
      expect(r.WE).toBeCloseTo(g.monate[i].WE + erg.monate[i].dWE, 0);
      expect(r.Z).toBeCloseTo(g.monate[i].Z + erg.monate[i].dZ, 0);
      expect(r.R).toBeCloseTo(g.monate[i].R + erg.monate[i].dR, 0);
    }
    expect(vergleichVorherNachher(e, neu)[2027].nachher.U).toBeCloseTo(erg.jahre[2027].umsatz, 0);
  });

  it("ersetzt frühere Übernahmen und lässt andere Anpassungen stehen", () => {
    const nochmal = uebernahme({ ...e, adjustments: neu }, g, erg);
    expect(nochmal).toEqual(neu);
    expect(nochmal.filter((a) => a.tag === "einkauf")).toEqual(adj);
    expect(uebernahme({ ...e, adjustments: neu }, g, leer)).toEqual(adj);
  });
});

describe("Speicher", () => {
  it("übernimmt den alten Stand und verwirft Kaputtes", () => {
    const s = liesSpeicher(null, JSON.stringify({ einzel: 100, ab: "2027-02", dauer: 2 }), "2027-01");
    expect(Object.keys(s.aktiv.werte.nachkauf ?? {})).toEqual(["2027-02", "2027-03"]);
    expect(liesSpeicher("{kaputt", null, "2027-01").aktiv).toEqual(leeresSzenario());
    const heil = { aktiv: { ...leeresSzenario(), grenzen: { "2027": 500 } }, gespeichert: [{ name: "A", szenario: leeresSzenario() }] };
    expect(liesSpeicher(JSON.stringify(heil), null, "2027-01")).toEqual(heil);
  });
});
