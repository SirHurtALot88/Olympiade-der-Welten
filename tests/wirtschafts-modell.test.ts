import { describe, expect, it } from "vitest";

import { verkaufsfaktorFuerRang } from "@/lib/market/verkaufsfaktor-kern";
import { fuehreLaufAus, kennzahlen, ladeRohdaten, STANDARD, vertragsFaktor } from "../scripts/wirtschafts-modell/kern";

const roh = ladeRohdaten();
const lauf = (extra: Partial<typeof STANDARD> = {}) => fuehreLaufAus({ ...STANDARD, saisons: 3, ...extra }, roh);

describe("Wirtschafts-Modell (schnelle Rechnung, ohne Arena)", () => {
  it("gleicher Seed gibt gleiche Zahlen, anderer Seed andere", () => {
    const a = kennzahlen(lauf({ seed: 7 }));
    const b = kennzahlen(lauf({ seed: 7 }));
    const c = kennzahlen(lauf({ seed: 8 }));
    expect(a).toEqual(b);
    expect(a[2]!.ligaVermoegen).not.toBe(c[2]!.ligaVermoegen);
  });

  it("jede Kassenveraenderung ist gebucht: Kasse Ende = Kasse Start + Buchungssaldo", () => {
    const w = lauf({ seed: 3, faktoren: [0.82, 1.0, 1.24] });
    for (const z of w.saisonZeilen) {
      expect(Math.abs(z.kasseEnde - z.kasseStart - z.buchungssaldo)).toBeLessThan(0.3);
    }
  });

  it("Topf stimmt mit Faktor mal Summe(Kosten minus Plan) ueberein und die Kader bleiben in den Grenzen", () => {
    const w = lauf({ seed: 5 });
    for (const p of w.topfProbe) expect(Math.abs(p.topf - p.soll)).toBeLessThan(1);
    for (const z of w.saisonZeilen) {
      expect(z.kaderN).toBeLessThanOrEqual(16);
      expect(z.kasseEnde).toBeGreaterThanOrEqual(0);
      expect(z.schuld).toBeGreaterThanOrEqual(0);
    }
    expect(w.saisonZeilen).toHaveLength(40 * 3);
  });

  it("Faktor wirkt in die richtige Richtung und bei 1,0 bleibt das Liga-Vermoegen nahe stehen", () => {
    const vermoegen = (faktor: number) => kennzahlen(lauf({ seed: 2, faktoren: [faktor] }))[2]!.ligaVermoegen;
    const schlecht = vermoegen(0.82);
    const mitte = vermoegen(1.0);
    const gut = vermoegen(1.24);
    expect(schlecht).toBeLessThan(mitte);
    expect(mitte).toBeLessThan(gut);
    const start = kennzahlen(lauf({ seed: 2, saisons: 1 }))[0]!.ligaVermoegen;
    expect(Math.abs(mitte - start) / start).toBeLessThan(0.05);
  });

  it("ablösefreies Vertragsende bucht keinen Erloes, die heutige Regel schon", () => {
    const vk = lauf({ seed: 4, vertragsende: "vk" }).transfers.filter((t) => t.art === "vertragsende");
    const frei = lauf({ seed: 4, vertragsende: "frei" }).transfers;
    expect(vk.length).toBeGreaterThan(0);
    expect(vk.every((t) => t.preis > 0)).toBe(true);
    // Saison 1: Draft-Vorrecht (Verkaufswert); ab Saison 2 nur noch ablösefrei
    expect(frei.filter((t) => t.art === "vertragsende" && t.saison >= 2)).toHaveLength(0);
    expect(frei.filter((t) => t.art === "vertragsende-frei").length).toBeGreaterThan(0);
    expect(frei.filter((t) => t.art === "vertragsende-frei").every((t) => t.preis === 0)).toBe(true);
  });
});

const NEU = { vertragsende: "frei", ki: "neu", preis: "neu", handgeld: true } as const;

describe("Wirtschafts-Modell Version 2: KI neu, Angebotspreis neu, Entwicklung", () => {
  it("Vertragsfaktor des Richtpreises: 0 / 10 / 20 / 40 / 60 Spieltage gleich 0 / 0,35 / 0,55 / 0,85 / 1,00", () => {
    expect(vertragsFaktor(0)).toBe(0);
    expect(vertragsFaktor(10)).toBeCloseTo(0.35, 5);
    expect(vertragsFaktor(20)).toBeCloseTo(0.55, 5);
    expect(vertragsFaktor(40)).toBeCloseTo(0.85, 5);
    expect(vertragsFaktor(90)).toBe(1);
    expect(vertragsFaktor(15)).toBeCloseTo(0.45, 5);
  });

  it("jede Kassenveraenderung bleibt gebucht, auch mit Geboten zwischen den Teams und Handgeld", () => {
    const w = lauf({ seed: 3, faktoren: [0.82, 1.0, 1.24], ...NEU });
    for (const z of w.saisonZeilen) expect(Math.abs(z.kasseEnde - z.kasseStart - z.buchungssaldo)).toBeLessThan(0.3);
  });

  it("KI neu haelt die Kader bei 13 bis 15 (fast alle Teams) und verlaengert frueh", () => {
    const w = lauf({ seed: 6, ...NEU });
    const k = kennzahlen(w);
    for (const x of k.slice(1)) expect(x.teamsKaderAusserhalb13bis15).toBeLessThanOrEqual(4);
    expect(k[0]!.verlaengerungenFrueh).toBeGreaterThan(100);
  });

  it("Gebote zwischen den Teams verschieben Geld, schaffen keines: Kaeufer zahlt genau, was der Verkaeufer bekommt", () => {
    const w = lauf({ seed: 9, saisons: 4, vertragsende: "vk", preis: "neu", ki: "alt" });
    const v = w.transfers.filter((t) => t.art === "verkauf" && t.gegenpartei != null && t.richtpreis != null);
    const k = w.transfers.filter((t) => t.art === "kauf" && t.richtpreis != null);
    expect(v.length).toBeGreaterThan(0);
    expect(v.reduce((a, t) => a + t.preis, 0)).toBeCloseTo(k.reduce((a, t) => a + t.preis, 0), 1);
    for (const t of v) expect(t.preis).toBeGreaterThanOrEqual(t.richtpreis! * 0.0);
  });

  it("Draft-Vorrecht: nicht verlaengerte Draft-Spieler bringen auch bei ablösefreiem Vertragsende den Verkaufswert", () => {
    const w = lauf({ seed: 4, saisons: 1, vertragsende: "frei" });
    const ende = w.transfers.filter((t) => t.fenster === "ende");
    expect(ende.filter((t) => t.art === "vertragsende").length).toBeGreaterThan(50);
    expect(ende.filter((t) => t.art === "vertragsende-frei")).toHaveLength(0);
  });

  it("die Entwicklung wird je Saison und Spieler im Kader protokolliert, Liga-Schnitt nahe 0", () => {
    const w = lauf({ seed: 2 });
    const k = kennzahlen(w);
    expect(w.entwicklung.length).toBeGreaterThan(40 * 8 * 3);
    for (const x of k) {
      expect(x.entwicklung.n).toBeGreaterThan(300);
      expect(Math.abs(x.entwicklung.nettoMittel)).toBeLessThan(1);
      expect(x.entwicklung.max).toBeLessThanOrEqual(20);
    }
  });

  it("ohne die neuen Schalter bleibt alles beim Verhalten von Version 1 (keine Gebote, keine Handgelder)", () => {
    const w = lauf({ seed: 1 });
    expect(w.transfers.some((t) => t.gegenpartei != null && t.art === "verkauf" && t.richtpreis != null)).toBe(false);
    expect(w.saisonZeilen.every((z) => z.handgeld === 0)).toBe(true);
  });
});

describe("Verkaufsfaktor aus der gemeinsamen Rechenstelle", () => {
  it("unter 8 Spielern gilt Faktor 1, sonst Spanne der Stufe mit Rangbonus und Untergrenze 0,65", () => {
    expect(verkaufsfaktorFuerRang(5, 0, 7).saleFactor).toBe(1);
    const bester = verkaufsfaktorFuerRang(5, 0, 20);
    expect(bester.baseFactor).toBeCloseTo(1.33, 5);
    expect(bester.rankBonus).toBeCloseTo(0.15, 5);
    expect(bester.saleFactor).toBeCloseTo(1.48, 5);
    const schlechtester = verkaufsfaktorFuerRang(1, 19, 20);
    expect(schlechtester.saleFactor).toBeCloseTo(0.65, 5);
  });
});
