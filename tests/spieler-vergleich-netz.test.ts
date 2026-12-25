/** Netz im Spieler-Vergleich (25.12.): in die Zeichnung kommt nur, was der Betrachter sehen darf. */
import { describe, expect, it } from "vitest";

import { netzSeiteAusZeile } from "@/app/foundation/spieler-modern/spieler-modell";
import { NETZ_GRUPPEN } from "@/lib/foundation/disziplin-netz-modell";

const disziplinen = NETZ_GRUPPEN.flatMap((g) => g.disziplinen).map((id) => ({ id }));
const wahr = Object.fromEntries(disziplinen.map((d, i) => [d.id, 43 + (i % 7)]));

type Zeile = Parameters<typeof netzSeiteAusZeile>[0];
const zeile = (teil: Partial<Zeile>): Zeile =>
  ({
    id: "p1",
    name: "Probe",
    stufe: 2,
    spannen: null,
    ovr: null,
    staerke: null,
    potenzial: null,
    ax: [],
    d: disziplinen.map((x) => wahr[x.id]!),
    at: [],
    player: { currentDisciplineValues: wahr, disciplineRatings: wahr },
    ...teil,
  }) as Zeile;

describe("netzSeiteAusZeile", () => {
  it("eigener Spieler: die Werte wie im Profil, ohne Band", () => {
    const seite = netzSeiteAusZeile(zeile({}), disziplinen);
    expect(seite.breite).toBe(0);
    expect(seite.spannen).toBeNull();
    for (const d of disziplinen) expect(seite.werte.get(d.id)).toBe(wahr[d.id]);
  });

  it.each([
    [0, 10],
    [1, 5],
  ] as const)("Nebel-Stufe %i: nur Untergrenzen in %ier-Schritten, nie der wahre Wert", (stufe, breite) => {
    const seite = netzSeiteAusZeile(zeile({ stufe }), disziplinen);
    expect(seite.breite).toBe(breite);
    for (const d of disziplinen) {
      const gezeigt = seite.werte.get(d.id)!;
      expect(gezeigt).toBe(Math.floor(wahr[d.id]! / breite) * breite);
    }
  });

  it("Scouting-Spannen: es zählen die Spannen, keine Einzelwerte", () => {
    const spanne = { von: 30, bis: 50, exakt: false };
    const liste = disziplinen.map(() => spanne);
    const seite = netzSeiteAusZeile(zeile({ stufe: 0, spannen: { ov: null, st: null, pot: null, ax: [], d: liste, at: [] } }), disziplinen);
    expect(seite.werte.size).toBe(0);
    for (const d of disziplinen) expect(seite.spannen?.[d.id]).toEqual(spanne);
  });
});
