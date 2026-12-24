import { describe, expect, it } from "vitest";

import { mappeSpaltenVorlage, MAPPE_SPALTEN } from "@/app/foundation/scouting-plan/mappe-spalten";
import { standardBreiten } from "@/app/foundation/shared/spalten-layout";
import { nebelKorb } from "@/lib/foundation/nebel-korb";
import { SCOUT_IRRTUM_PUNKTE, scoutIrrtum } from "@/lib/scouting/scout-irrtum";
import { scoreToScoutGrade } from "@/lib/scouting/scout-verdict-service";
import { scoutFitFarbe, scoutNote, scoutNoteFarbe, scoutNotePunkte, scoutNoteZerlegung, type ScoutNoteEingabe, type ScoutNoteRahmen } from "@/lib/scouting/scout-plan-note";

const reihe = Array.from({ length: 101 }, (_, i) => i);
const rahmen: ScoutNoteRahmen = { feld: { staerke: reihe, potenzial: reihe, gehalt: reihe, marktwert: reihe }, eigene: {}, gehaltDeckel: 80, spezialist: 90 };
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

  it("ein Star, der so teuer wie stark ist, ist nicht von selbst eine 1", () => {
    const star = scoutNote(rahmen, spieler({ staerke: genau(97), potenzial: genau(97), gehalt: genau(97), marktwert: genau(97) }))!;
    expect(star.stufe).toBeGreaterThanOrEqual(2);
  });

  it("viele Sterne kosten nur den halben Aufschlag: ein starker, fair bezahlter Spieler bekommt eine 1 (24.12.)", () => {
    const fair = scoutNote(rahmen, spieler({ staerke: genau(97), potenzial: genau(97), gehalt: genau(79), marktwert: genau(97) }))!;
    expect(fair.stufe).toBe(1);
    // Preisrang 0,88, Stärkerang 0,97: Teil „Preis“ = 0,5 + 0,09 − 0,5 · 0,38 = 0,40 statt 0,21.
    expect(fair.zerlegung.teile.find((t) => t.id === "preis")!.punkte).toBeGreaterThanOrEqual(-6);
  });

  it("zu teuer ist höchstens eine 4, eine gemiedene Rasse höchstens eine 5", () => {
    const teuer = scoutNote(rahmen, spieler({ staerke: genau(95), gehalt: genau(95) }))!;
    expect(teuer.stufe).toBeGreaterThanOrEqual(4);
    expect(teuer.drueckt[0]).toBe("für uns zu teuer");
    expect(scoutNote(rahmen, spieler({ gemieden: true }))!.stufe).toBeGreaterThanOrEqual(5);
  });

  it("unter 20 % Wissen keine Note, sonst immer genau eine (Chris, 22.12.)", () => {
    expect(scoutNote(rahmen, spieler({ wissen: 10 }))).toBeNull();
    const breit = scoutNote(rahmen, spieler({ wissen: 30, staerke: { von: 40, bis: 90 }, gehalt: { von: 20, bis: 70 } }))!;
    expect(breit.text).toMatch(/^\d[+−]?$/);
    expect(breit.sicher).toBe("erster Eindruck");
    expect(scoutNote(rahmen, spieler({ wissen: 60 }))!.sicher).toBe("recht sicher");
    expect(scoutNote(rahmen, spieler())!.sicher).toBe("sicher");
  });

  it("der Irrtum des Scouts ist je Klub und Spieler fest, schrumpft mit dem Wissen und ist bei 100 % null", () => {
    let groesster = 0;
    for (let i = 0; i < 200; i += 1) {
      const frueh = scoutIrrtum("T-A", `p${i}`, 25);
      expect(scoutIrrtum("T-A", `p${i}`, 25)).toBe(frueh);
      expect(Math.abs(scoutIrrtum("T-A", `p${i}`, 75))).toBeLessThanOrEqual(Math.abs(frueh));
      expect(Math.abs(scoutIrrtum("T-A", `p${i}`, 100))).toBe(0);
      expect(Math.abs(frueh)).toBeLessThanOrEqual(SCOUT_IRRTUM_PUNKTE);
      groesster = Math.max(groesster, Math.abs(frueh - scoutIrrtum("T-B", `p${i}`, 25)));
    }
    // Zwei Klubs dürfen denselben Spieler verschieden sehen.
    expect(groesster).toBeGreaterThan(6);
  });

  it("der Irrtum verschiebt die Note, die Deckel bleiben", () => {
    expect(scoutNotePunkte(rahmen, spieler({ irrtum: 10 }))).toBeGreaterThan(scoutNotePunkte(rahmen, spieler({ irrtum: -10 })));
    expect(scoutNotePunkte(rahmen, spieler({ gehalt: genau(95), irrtum: 16 }))).toBeLessThanOrEqual(30);
  });
});

describe("Wort-Urteil und Note aus einer Rechnung", () => {
  it("ab Note 4 kein grünes Urteil, der Satz nennt den Grund", () => {
    for (const staerke of [10, 40, 70, 97]) {
      for (const gehalt of [5, 50, 95]) {
        for (const alter of [20, 28, 37]) {
          const n = scoutNote(rahmen, spieler({ alter, staerke: genau(staerke), potenzial: genau(Math.min(100, staerke + 20)), gehalt: genau(gehalt), marktwert: genau(gehalt) }))!;
          if (n.stufe >= 4) expect(["warn", "nein"]).toContain(n.ton);
          if (n.stufe <= 2) expect(["gut", "talent"]).toContain(n.ton);
          if (n.drueckt[0] === "für uns zu teuer") expect(n.satz.toLowerCase()).toContain("für uns zu teuer");
        }
      }
    }
  });

  it("das Wort nennt die Rolle", () => {
    expect(scoutNote(rahmen, spieler({ staerke: genau(95) }))!.wort).toBe("Stammspieler");
    expect(scoutNote(rahmen, spieler({ beste: 95 }))!.wort).toBe("Spezialist");
    expect(scoutNote(rahmen, spieler({ alter: 20, staerke: genau(50), potenzial: genau(90) }))!.wort).toBe("Talent");
    expect(scoutNote(rahmen, spieler())!.wort).toBe("Ergänzung");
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

describe("Scout-Note: Farbe (Chris, 24.12.)", () => {
  it("Heat-Skala: 1 blau, 2 grün, 3 gelb, 4 orange, 5 und 6 rot; ohne Note keine Farbe", () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => scoutNoteFarbe(n))).toEqual(["blau", "gruen", "gelb", "orange", "rot", "rot"]);
    expect(scoutNoteFarbe(null)).toBeNull();
    expect(scoutNoteFarbe(0)).toBeNull();
  });
});

describe("Scout-Mappe: Gehalt- und Fit-Farbe (Chris, 24.12.)", () => {
  it("Fit: hohe Pluswerte blau und grün, um null gelb, Minus orange und rot", () => {
    expect([17, 12, 8, 6, 5, 0, -5, -6, -11, -12].map(scoutFitFarbe)).toEqual(["blau", "blau", "gruen", "gruen", "gelb", "gelb", "gelb", "orange", "orange", "rot"]);
  });

  it("Spalten: unberührt bleibt die alte Spur, gezogen gilt genau die Breite", () => {
    const standard = standardBreiten(MAPPE_SPALTEN);
    const ohne = mappeSpaltenVorlage(standard);
    expect(ohne.vorlage).toContain("minmax(calc(var(--u) * 7), 1.2fr)");
    expect(ohne.minBreite).toBeCloseTo(68.6, 1);
    const gezogen = mappeSpaltenVorlage({ ...standard, por: 6 });
    expect(gezogen.vorlage).toContain("calc(var(--u) * 6)");
    expect(gezogen.minBreite).toBeCloseTo(72, 1);
  });
});

describe("Scout-Note als Punkte je Teil (24.12.)", () => {
  const teuer: ScoutNoteRahmen = { ...rahmen, eigene: { a: 50, b: 60 }, gehaltDeckel: 60 };

  it("50 plus die gezeigten Teile ergibt die gezeigte Summe, und die Summe (oder die Kappung) ergibt die gezeigte Note", () => {
    let kappungen = 0;
    for (const alter of [19, 23, 27, 32, 38])
      for (const staerke of [3, 41, 58, 77, 99])
        for (const gehalt of [2, 33, 59, 62, 97])
          for (const irrtum of [-9.7, -1.3, 0, 4.4, 9.9])
            for (const gemieden of [false, true]) {
              const s = spieler({ alter, staerke: genau(staerke), potenzial: genau(Math.min(100, staerke + 17)), gehalt: genau(gehalt), marktwert: genau(gehalt), irrtum, gemieden, fit: irrtum, disziplinen: { a: genau(staerke), b: genau(staerke) } });
              const z = scoutNoteZerlegung(teuer, s);
              const n = scoutNote(teuer, s)!;
              expect(50 + z.teile.reduce((a, t) => a + t.punkte, 0)).toBe(z.summe);
              expect(scoreToScoutGrade(z.kappung?.auf ?? z.summe).label).toBe(n.text);
              expect(z.teile.some((t) => t.id === "alter")).toBe(alter >= 32);
              if (z.kappung) kappungen++;
              else expect(z.summe).toBe(Math.floor(n.punkte));
            }
    expect(kappungen).toBeGreaterThan(0);
  });

  it("die Kappung nennt den Grund", () => {
    const star = spieler({ staerke: genau(99), potenzial: genau(99), gehalt: genau(90), marktwert: genau(1), disziplinen: { a: genau(99), b: genau(99) }, fit: 20 });
    expect(scoutNoteZerlegung(teuer, star).kappung).toEqual({ auf: 30, grund: "für uns zu teuer" });
    expect(scoutNoteZerlegung(teuer, { ...star, gemieden: true }).kappung).toEqual({ auf: 16, grund: "von einer Rasse, die wir meiden" });
    expect(scoutNoteZerlegung(rahmen, spieler()).kappung).toBeNull();
  });
});

describe("Wer nicht ins Budget passt, bekommt höchstens eine 2− (24.12.)", () => {
  const top = { staerke: genau(97), potenzial: genau(97), gehalt: genau(20), marktwert: genau(20) };

  it.each([
    ["Restgehalt", { restGehalt: 10 }],
    ["Kasse", { kasseFrei: 10 }],
  ])("%s reicht nicht: 2−, und die Aufschlüsselung nennt es", (_, grenze) => {
    const eng = { ...rahmen, ...grenze };
    const note = scoutNote(eng, spieler(top))!;
    expect(note.text).toBe("2−");
    expect(note.passtNicht).toBe(true);
    expect(note.zerlegung.kappung).toEqual({ auf: 67, grund: "zu teuer: höchstens 2−" });
    expect(50 + note.zerlegung.teile.reduce((a, t) => a + t.punkte, 0)).toBe(note.zerlegung.summe);
  });

  it("passt er, oder gehört er uns schon, bleibt die 1", () => {
    expect(scoutNote({ ...rahmen, restGehalt: 30, kasseFrei: 30 }, spieler(top))!.stufe).toBe(1);
    expect(scoutNote({ ...rahmen, restGehalt: 0, kasseFrei: 0 }, spieler({ ...top, eigener: true }))!.stufe).toBe(1);
  });
});
