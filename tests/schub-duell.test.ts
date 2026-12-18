import { describe, expect, it } from "vitest";
import {
  SCHUB_FAKTOREN,
  neuesSchubDuell,
  schubBeitragWirksam,
  schubKraft,
  schubSchritt,
  schubSieger,
  type SchubFigur,
  type SchubDuellZustand,
} from "@/lib/resolve/schub-duell";

const fig = (id: string, beitrag = 1, pusteFaktor?: number): SchubFigur => ({ id, beitrag, ...(pusteFaktor === undefined ? {} : { pusteFaktor }) });
const seite = (...figuren: SchubFigur[]) => ({ figuren });

describe("schub-duell: Kraft, Griffe, abnehmender Faktor", () => {
  it("Faktor-Tabelle faellt streng ab und beginnt bei 1", () => {
    expect(SCHUB_FAKTOREN[0]).toBe(1);
    for (let i = 1; i < SCHUB_FAKTOREN.length; i += 1) expect(SCHUB_FAKTOREN[i]).toBeLessThan(SCHUB_FAKTOREN[i - 1]);
  });

  it("jede weitere Figur schiebt weniger als die davor", () => {
    const k = (n: number) => schubKraft(seite(...Array.from({ length: n }, (_, i) => fig(`f${i}`))), 6).kraft;
    expect(k(1)).toBe(1);
    expect(k(2)).toBeCloseTo(1.8, 6);
    expect(k(3)).toBeCloseTo(2.45, 6);
    for (let n = 2; n <= 6; n += 1) expect(k(n) - k(n - 1)).toBeLessThan(k(n - 1) - k(n - 2));
  });

  it("begrenzte Griffe: nur die staerksten packen an, der Rest bleibt ohne Griff", () => {
    const r = schubKraft(seite(fig("a", 1), fig("b", 3), fig("c", 2)), 2);
    expect(r.kraft).toBeCloseTo(3 * 1 + 2 * 0.8, 6);
    expect(r.ohneGriff).toEqual(["a"]);
  });

  it("sechs Figuren ueberrollen zwei bei vier Griffen nicht einfach", () => {
    const sechs = schubKraft(seite(...Array.from({ length: 6 }, (_, i) => fig(`s${i}`))), 4).kraft;
    const zweiStark = schubKraft(seite(fig("x", 2.2), fig("y", 2.2)), 4).kraft;
    expect(sechs).toBeCloseTo(1 + 0.8 + 0.65 + 0.55, 6);
    expect(zweiStark).toBeGreaterThan(sechs);
  });

  it("Gleichstand der Beitraege entscheidet die id, nicht die Reihenfolge der Eingabe", () => {
    const r1 = schubKraft(seite(fig("b"), fig("a"), fig("c")), 2);
    const r2 = schubKraft(seite(fig("c"), fig("a"), fig("b")), 2);
    expect(r1).toEqual(r2);
    expect(r1.ohneGriff).toEqual(["c"]);
  });

  it("Ermuedung: pusteFaktor skaliert den Beitrag, ungueltige Werte werden begrenzt", () => {
    expect(schubBeitragWirksam(fig("a", 2, 0.5))).toBe(1);
    expect(schubBeitragWirksam(fig("a", 2, 7))).toBe(2);
    expect(schubBeitragWirksam(fig("a", 2, -1))).toBe(0);
    expect(schubBeitragWirksam(fig("a", Number.NaN))).toBe(0);
    expect(schubBeitragWirksam(fig("a", -3))).toBe(0);
    expect(schubBeitragWirksam(fig("a", 2))).toBe(2);
  });

  it("null Griffe heisst keine Kraft", () => {
    expect(schubKraft(seite(fig("a")), 0).kraft).toBe(0);
  });
});

describe("schub-duell: Lage, Totzone, Stillstand", () => {
  it("neuer Zustand liegt in der Mitte mit den gewuenschten Griffen", () => {
    const z = neuesSchubDuell({ griffeA: 3, griffeB: 5 });
    expect(z).toMatchObject({ lage: 0, griffeA: 3, griffeB: 5, zuletzt: 0 });
    expect(neuesSchubDuell({ lage: 9 }).lage).toBe(1);
  });

  it("Gleichstand heisst Stillstand: Lage bleibt, auch ueber viele Schritte", () => {
    let z = neuesSchubDuell();
    for (let i = 0; i < 100; i += 1) z = schubSchritt(z, seite(fig("a"), fig("b")), seite(fig("c"), fig("d")), 0.5).zustand;
    expect(z.lage).toBe(0);
    const r = schubSchritt(z, seite(fig("a")), seite(fig("c")), 1);
    expect(r.anzeige.fuehrt).toBeNull();
    expect(r.anzeige.text).toContain("Stillstand");
  });

  it("knapper Vorsprung innerhalb der Totzone bewegt nichts", () => {
    const z = neuesSchubDuell({ totzone: 0.2 });
    const r = schubSchritt(z, seite(fig("a", 1.15)), seite(fig("c", 1)), 5);
    expect(r.zustand.lage).toBe(0);
    expect(r.ereignisse).toEqual([]);
  });

  it("ueber der Totzone bewegt sich die Lage zur staerkeren Seite, mit dem Teil ueber der Totzone", () => {
    const z = neuesSchubDuell({ totzone: 0.2, tempo: 0.1 });
    const r = schubSchritt(z, seite(fig("a", 1.7)), seite(fig("c", 1)), 2);
    expect(r.zustand.lage).toBeCloseTo((0.7 - 0.2) * 0.1 * 2, 6);
    expect(r.anzeige.fuehrt).toBe("A");
    expect(r.ereignisse).toEqual([{ art: "schub", seite: "A", lage: r.zustand.lage }]);
    const rueck = schubSchritt(z, seite(fig("a", 1)), seite(fig("c", 1.7)), 2);
    expect(rueck.zustand.lage).toBeCloseTo(-0.1, 6);
    expect(rueck.anzeige.fuehrt).toBe("B");
  });

  it("Lage bleibt in -1 bis 1, Sieg erst bei der Schwelle", () => {
    let z = neuesSchubDuell({ tempo: 1 });
    const ereignisse: string[] = [];
    for (let i = 0; i < 10; i += 1) {
      const r = schubSchritt(z, seite(fig("a", 3)), seite(fig("c", 1)), 1);
      z = r.zustand;
      ereignisse.push(...r.ereignisse.map((e) => e.art));
    }
    expect(z.lage).toBe(1);
    expect(schubSieger(z)).toBe("A");
    expect(ereignisse.filter((a) => a === "ueber-die-linie")).toHaveLength(1);
    expect(schubSieger({ ...z, lage: 0.7 })).toBeNull();
    expect(schubSieger({ ...z, lage: 0.7 }, 0.6)).toBe("A");
    expect(schubSieger({ ...z, lage: -0.7 }, 0.6)).toBe("B");
    expect(schubSieger({ ...z, lage: -1 })).toBe("B");
  });

  it("Fuehrungswechsel und Stillstand-Eintritt erzeugen je ein Ereignis", () => {
    let z: SchubDuellZustand = neuesSchubDuell({ tempo: 0.5, lage: 0.1 });
    const r1 = schubSchritt(z, seite(fig("a", 1)), seite(fig("c", 2)), 1);
    expect(r1.ereignisse.map((e) => e.art)).toEqual(["schub", "fuehrungswechsel"]);
    expect(r1.ereignisse[1]).toMatchObject({ seite: "B" });
    z = r1.zustand;
    const r2 = schubSchritt(z, seite(fig("a", 1)), seite(fig("c", 1)), 1);
    expect(r2.ereignisse.map((e) => e.art)).toEqual(["stillstand"]);
    const r3 = schubSchritt(r2.zustand, seite(fig("a", 1)), seite(fig("c", 1)), 1);
    expect(r3.ereignisse).toEqual([]);
  });

  it("Ermuedung dreht ein Duell: erschoepfte Seite verliert den Balken", () => {
    let z = neuesSchubDuell({ tempo: 0.2 });
    const frisch = [fig("a", 1), fig("b", 1)];
    const platt = (p: number) => [fig("c", 1, p), fig("d", 1, p)];
    expect(schubSchritt(z, seite(...frisch), seite(...platt(1)), 1).zustand.lage).toBe(0);
    z = schubSchritt(z, seite(...frisch), seite(...platt(0.5)), 2).zustand;
    expect(z.lage).toBeGreaterThan(0);
  });

  it("Rueckrollen: ohne Schieber rollt die Last zur Mitte, nur wenn der Schalter es verlangt", () => {
    const start = neuesSchubDuell({ lage: 0.5, rueckrollTempo: 0.1 });
    const r = schubSchritt(start, seite(), seite(), 2);
    expect(r.zustand.lage).toBeCloseTo(0.3, 6);
    expect(r.ereignisse.map((e) => e.art)).toEqual(["rueckrollen"]);
    expect(r.anzeige.text).toContain("rollt zurueck");
    expect(schubSchritt(neuesSchubDuell({ lage: 0.5 }), seite(), seite(), 2).zustand.lage).toBe(0.5);
    expect(schubSchritt(start, seite(), seite(), 99).zustand.lage).toBe(0);
    // Nur Gleichstand mit Kraft ist Stillstand, kein Rueckrollen.
    expect(schubSchritt(start, seite(fig("a")), seite(fig("c")), 2).zustand.lage).toBe(0.5);
  });

  it("Griffe lassen sich zwischen Schritten aendern (Zustand ist ein reiner Wert)", () => {
    const z = neuesSchubDuell({ griffeA: 1, griffeB: 1, tempo: 0.1 });
    const mitMehr = { ...z, griffeA: 3 };
    const a = seite(fig("a"), fig("b"), fig("c"));
    expect(schubSchritt(z, a, seite(fig("x")), 1).anzeige.kraftA).toBe(1);
    expect(schubSchritt(mitMehr, a, seite(fig("x")), 1).anzeige.kraftA).toBeCloseTo(2.45, 6);
    expect(z.griffeA).toBe(1);
  });
});

describe("schub-duell: rein und deterministisch", () => {
  it("der alte Zustand bleibt unveraendert, gleiche Eingabe gleiche Ausgabe", () => {
    const z = neuesSchubDuell({ lage: 0.2 });
    const kopie = JSON.stringify(z);
    const a = schubSchritt(z, seite(fig("a", 2)), seite(fig("c")), 1);
    const b = schubSchritt(z, seite(fig("a", 2)), seite(fig("c")), 1);
    expect(JSON.stringify(z)).toBe(kopie);
    expect(a).toEqual(b);
    expect(a.zustand).not.toBe(z);
  });

  it("dt 0, negativ oder NaN aendert die Lage nicht", () => {
    const z = neuesSchubDuell();
    for (const dt of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(schubSchritt(z, seite(fig("a", 5)), seite(), dt).zustand.lage).toBe(0);
    }
  });

  it("Schrittweite ist unerheblich bis auf Rundung (gleicher Weg in einem oder zehn Schritten)", () => {
    let z = neuesSchubDuell({ tempo: 0.05 });
    for (let i = 0; i < 10; i += 1) z = schubSchritt(z, seite(fig("a", 2)), seite(fig("c")), 0.1).zustand;
    const eins = schubSchritt(neuesSchubDuell({ tempo: 0.05 }), seite(fig("a", 2)), seite(fig("c")), 1).zustand;
    expect(z.lage).toBeCloseTo(eins.lage, 5);
  });
});
