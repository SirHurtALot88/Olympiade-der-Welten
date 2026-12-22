import { describe, expect, it } from "vitest";

import { nebelKorb } from "@/lib/foundation/nebel-korb";
import { scoutNote, scoutNotePunkte, type ScoutNoteEingabe, type ScoutNoteRahmen } from "@/lib/scouting/scout-plan-note";

const reihe = Array.from({ length: 101 }, (_, i) => i);
const rahmen: ScoutNoteRahmen = { feld: { staerke: reihe, potenzial: reihe, gehalt: reihe, marktwert: reihe }, eigene: {}, gehaltDeckel: 80 };
const genau = (x: number) => ({ von: x, bis: x });
const spieler = (x: Partial<ScoutNoteEingabe> = {}): ScoutNoteEingabe => ({
  wissen: 100,
  alter: 26,
  staerke: genau(70),
  potenzial: genau(75),
  gehalt: genau(50),
  marktwert: genau(50),
  disziplinen: {},
  fit: 0,
  soeldner: false,
  bevorzugt: false,
  gemieden: false,
  ...x,
});

describe("Scout-Note 1+ bis 6 (Chris 22.12.)", () => {
  it("Preis-Leistung zählt: derselbe Spieler ist günstiger besser benotet", () => {
    expect(scoutNotePunkte(rahmen, spieler({ gehalt: genau(20), marktwert: genau(20) }))).toBeGreaterThan(scoutNotePunkte(rahmen, spieler()));
  });

  it("ein teurer Star ist nicht von selbst eine 1", () => {
    const star = scoutNote(rahmen, spieler({ staerke: genau(97), potenzial: genau(97), gehalt: genau(79), marktwert: genau(97) }))!;
    expect(star.stufe).toBeGreaterThanOrEqual(2);
  });

  it("zu teuer ist höchstens eine 4, eine gemiedene Rasse höchstens eine 5", () => {
    const teuer = scoutNote(rahmen, spieler({ staerke: genau(95), gehalt: genau(95) }))!;
    expect(teuer.stufe).toBeGreaterThanOrEqual(4);
    expect(teuer.drueckt).toContain("Gehalt sprengt das Budget");
    expect(scoutNote(rahmen, spieler({ gemieden: true }))!.stufe).toBeGreaterThanOrEqual(5);
  });

  it("unter 20 % Wissen keine Note, bei breiten Spannen eine Notenspanne", () => {
    expect(scoutNote(rahmen, spieler({ wissen: 10 }))).toBeNull();
    const breit = scoutNote(rahmen, spieler({ wissen: 30, staerke: { von: 40, bis: 90 }, gehalt: { von: 20, bis: 70 } }))!;
    expect(breit.text).toMatch(/^\d–\d$/);
    expect(scoutNote(rahmen, spieler())!.text).toMatch(/^\d[+−]?$/);
  });
});

describe("Nebel-Körbe enden bei 100 (Chris 22.12.)", () => {
  it("zeigt nie mehr als 100 und der wahre Wert liegt im Korb", () => {
    for (const breite of [5, 10]) {
      for (let wert = 0; wert <= 100; wert += 1) {
        const { von, bis } = nebelKorb(wert, breite);
        expect(bis).toBeLessThanOrEqual(100);
        expect(wert).toBeGreaterThanOrEqual(von);
        expect(wert).toBeLessThanOrEqual(bis);
        expect(bis).toBeGreaterThan(von);
      }
    }
    expect(nebelKorb(100, 10)).toEqual({ von: 90, bis: 100 });
    expect(nebelKorb(73, 10)).toEqual({ von: 70, bis: 79 });
  });
});
