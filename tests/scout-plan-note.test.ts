import { describe, expect, it } from "vitest";

import { mappeSpaltenVorlage, MAPPE_SPALTEN } from "@/app/foundation/scouting-plan/mappe-spalten";
import { standardBreiten } from "@/app/foundation/shared/spalten-layout";
import { nebelKorb } from "@/lib/foundation/nebel-korb";
import { SCOUT_IRRTUM_PUNKTE, scoutIrrtum } from "@/lib/scouting/scout-irrtum";
import { scoutBezahlbar, scoutFitFarbe, scoutNote, scoutNoteAusPunkten, scoutNoteFarbe, scoutNotePunkte, scoutNoteZerlegung, type ScoutNoteEingabe, type ScoutNoteRahmen } from "@/lib/scouting/scout-plan-note";

const reihe = Array.from({ length: 101 }, (_, i) => i);
const ids = Array.from({ length: 20 }, (_, i) => `d${i}`);
const je = (x: number) => Object.fromEntries(ids.map((id) => [id, x]));
/** Ein Team, dessen Startplätze bei `start` und dessen Beste bei `best` liegen. */
const team = (start: number, best: number, traeger: number, x: Partial<ScoutNoteRahmen> = {}): ScoutNoteRahmen => ({
  feld: { staerke: reihe, potenzial: reihe, gehalt: reihe, marktwert: reihe },
  startplatz: je(start), spitze: je(best), ligaMitte: je(45), liga: null, leistungstraeger: traeger,
  gehaltRahmen: 400, kaderwert: 1000, namen: Object.fromEntries(ids.map((id) => [id, `Disziplin ${id}`])), gehaltDeckel: 80, spezialist: 90, ...x,
});
const rahmen = team(45, 60, 65);
const schwach = team(38, 52, 60);
const stark = team(66, 92, 80);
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
  const in_ = (n: number, x: number) => Object.fromEntries(ids.map((id, i) => [id, genau(i < n ? x : 30)]));
  const wege: Array<[string, Partial<ScoutNoteEingabe>, string]> = [
    ["Spitze", { disziplinen: in_(2, 99), gehalt: genau(30), marktwert: genau(30) }, "Nummer 1 in Disziplin d0 und Disziplin d1"],
    ["Breite", { disziplinen: in_(16, 60), gehalt: genau(30), marktwert: genau(30) }, "Verstärkt uns klar in 16 Disziplinen"],
    ["Zukunft", { alter: 19, staerke: genau(60), potenzial: genau(90), gehalt: genau(20), marktwert: genau(20) }, "Riesiges Potenzial mit 19 Jahren"],
  ];

  it.each(wege)("%s allein reicht für eine 1, mit Begründung (Chris, 02.01.)", (_, x, grund) => {
    const n = scoutNote(rahmen, spieler(x))!;
    expect(n.stufe).toBe(1);
    expect(n.grund).toContain(grund);
    // Die enge Spalte der Mappe schneidet nichts ab: Kopf und Zeile bleiben kurz.
    expect(n.kurz.kopf.length).toBeLessThanOrEqual(24);
    expect(n.kurz.zeile.length).toBeLessThanOrEqual(50);
  });

  it("nennt je Talent, worin es unsere Nummer 1 werden könnte, und rechnet nur mit den gezeigten Spannen (Koordinator, 02.01.)", () => {
    const talent = (id: string, potenzial = { von: 80, bis: 100 }) =>
      scoutNote(rahmen, spieler({ wissen: 25, alter: 19, staerke: { von: 50, bis: 70 }, potenzial, disziplinen: { ...in_(0, 0), [id]: { von: 50, bis: 74 } }, gehalt: genau(20), marktwert: genau(20) }))!;
    expect(talent("d3").grund).toContain("könnte in Disziplin d3");
    expect(talent("d7").grund).toContain("könnte in Disziplin d7");
    expect(talent("d3").kurz.zeile).toContain("Nr. 1 in Disziplin d3 möglich");
    // Eng oder weit: gleiche Mitte, gleiche Note. Wo der wahre Wert in der Spanne liegt, erfährt die Rechnung nie.
    expect(talent("d3", { von: 88, bis: 92 }).punkte).toBe(talent("d3").punkte);
  });

  it("im Draft (Kader im Aufbau) ist niemand „unsere Nummer 1“, die Note bleibt dieselbe (Chris, 02.01.)", () => {
    for (const [, x] of wege) {
      const n = scoutNote({ ...rahmen, imAufbau: true }, spieler(x))!;
      expect(`${n.grund} ${n.kurz.kopf} ${n.kurz.zeile}`).not.toMatch(/Nummer 1|Nr\. 1|Leistungsträger/);
      expect(n.punkte).toBe(scoutNote(rahmen, spieler(x))!.punkte);
    }
  });

  it("eine Lücke schließen allein reicht für eine 1 und nennt die Plätze", () => {
    const gegner = Object.fromEntries(Array.from({ length: 19 }, (_, i) => [`t${i}`, je(36 + i)]));
    const liga = { teamId: "wir", staerken: { ...gegner, wir: je(30) }, werte: Object.fromEntries(ids.map((id) => [id, [30, 30, 30, 30, 30, 30]])) };
    const n = scoutNote({ ...rahmen, liga }, spieler({ disziplinen: { d0: genau(99), d1: genau(99), d2: genau(99) }, gehalt: genau(30), marktwert: genau(30) }))!;
    expect(n.zerlegung.teile.find((t) => t.id === "luecke")!.punkte).toBeGreaterThan(0);
    expect(n.stufe).toBe(1);
  });

  it("je stärker das Team, desto schlechter die Note desselben Spielers", () => {
    for (const [, x] of wege) {
      const punkte = [schwach, rahmen, stark].map((r) => scoutNotePunkte(r, spieler(x)));
      expect(punkte[0]).toBeGreaterThanOrEqual(punkte[1]!);
      expect(punkte[1]).toBeGreaterThan(punkte[2]! + 15);
    }
    expect(scoutNote(rahmen, spieler())!.stufe).toBeGreaterThanOrEqual(5);
  });

  it("Preis-Leistung zählt: günstig hebt, teuer drückt, ein Riesengehalt kostet den Star die 1", () => {
    const breit = { disziplinen: in_(18, 75), staerke: genau(95) };
    const note = (gehalt: number, r = rahmen) => scoutNote(r, spieler({ ...breit, gehalt: genau(gehalt), marktwert: genau(gehalt) }))!;
    expect(note(30).punkte).toBeGreaterThan(note(70).punkte);
    expect(note(70).punkte).toBeGreaterThan(note(98).punkte);
    const arm = note(98, { ...rahmen, gehaltRahmen: 280 });
    expect(note(30).stufe).toBe(1);
    expect(arm.stufe).toBeGreaterThan(1);
    expect(arm.grund).toContain("ein Drittel unseres Gehalts");
    // Der eigene Spieler ist schon bezahlt.
    expect(scoutNote({ ...rahmen, gehaltRahmen: 250 }, spieler({ ...breit, gehalt: genau(98), marktwert: genau(98), eigener: true }))!.zerlegung.teile.find((t) => t.id === "preis")!.punkte).toBeGreaterThan(-11);
    // Ablösefrei ist besser als Ablöse.
    expect(scoutNotePunkte(rahmen, spieler({ ...breit, gehalt: genau(95), marktwert: genau(95), abloese: genau(0) }))).toBeGreaterThan(scoutNotePunkte(rahmen, spieler({ ...breit, gehalt: genau(95), marktwert: genau(95) })));
  });

  it("1+ nur mit Nachweis: halb bekannt und passend zur Kabine", () => {
    const top = { ...wege[2]![1], potenzial: genau(95), fit: 12 };
    expect(scoutNote(rahmen, spieler(top))!.text).toBe("1+");
    for (const ohne of [{ wissen: 25 }, { fit: -1, bevorzugt: true, disziplinen: in_(16, 80) }]) expect(scoutNote(rahmen, spieler({ ...top, ...ohne }))!.text).toBe("1");
    expect(scoutNote(rahmen, spieler({ ...top, wissen: 25 }))!.zerlegung.kappung!.grund).toContain("halb kennen");
  });

  it("eine gemiedene Rasse ist höchstens eine 5", () => {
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
    expect(scoutNotePunkte(rahmen, spieler({ gemieden: true, irrtum: 16 }))).toBeLessThanOrEqual(10);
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
    expect(ohne.vorlage).toContain("minmax(calc(var(--u) * 10), 1.5fr)");
    expect(ohne.minBreite).toBeCloseTo(70.3, 1);
    const gezogen = mappeSpaltenVorlage({ ...standard, por: 6 });
    expect(gezogen.vorlage).toContain("calc(var(--u) * 6)");
    expect(gezogen.minBreite).toBeCloseTo(72.1, 1);
  });
});

describe("Scout-Note als Punkte je Teil (24.12.)", () => {
  const teuer = team(50, 60, 60);

  it("die gezeigten Teile ergeben die Summe, und die Summe (oder die Kappung) ergibt die gezeigte Note", () => {
    let kappungen = 0;
    for (const alter of [19, 23, 27, 32, 38])
      for (const staerke of [3, 41, 58, 77, 99])
        for (const irrtum of [-9.7, -1.3, 0, 4.4, 9.9])
          for (const gemieden of [false, true]) {
            const s = spieler({ alter, staerke: genau(staerke), potenzial: genau(Math.min(100, staerke + 17)), irrtum, gemieden, fit: irrtum, disziplinen: Object.fromEntries(ids.map((id) => [id, genau(staerke)])) });
            const z = scoutNoteZerlegung(teuer, s);
            const n = scoutNote(teuer, s)!;
            expect(z.teile.reduce((a, t) => a + t.punkte, 0)).toBe(z.summe);
            expect(scoutNoteAusPunkten(z.kappung?.auf ?? z.summe).text).toBe(n.text);
            expect(z.teile.some((t) => t.id === "alter")).toBe(alter >= 32);
            if (z.kappung) kappungen++;
            else expect(z.summe).toBe(Math.floor(n.punkte));
          }
    expect(kappungen).toBeGreaterThan(0);
  });

  it("die Kappung nennt den Grund", () => {
    const star = spieler({ staerke: genau(99), potenzial: genau(99), disziplinen: Object.fromEntries(ids.map((id) => [id, genau(99)])), fit: 20 });
    expect(scoutNoteZerlegung(teuer, { ...star, gemieden: true }).kappung).toEqual({ auf: 10, grund: "von einer Rasse, die wir meiden" });
    expect(scoutNoteZerlegung(rahmen, spieler()).kappung).toBeNull();
  });
});

describe("Bezahlbar steht neben der Note (02.01.)", () => {
  const top = { staerke: genau(97), potenzial: genau(97), gehalt: genau(20), marktwert: genau(20) };

  it.each([
    ["Restgehalt", { restGehalt: 10 }],
    ["Kasse", { kasseFrei: 10 }],
    ["Gehaltsdeckel", { gehaltDeckel: 10 }],
  ])("%s reicht heute nicht: die Note bleibt, aber nicht bezahlbar", (_, grenze) => {
    const eng = { ...rahmen, ...grenze };
    expect(scoutNote(eng, spieler(top))!.punkte).toBe(scoutNote(rahmen, spieler(top))!.punkte);
    expect(scoutBezahlbar(eng, spieler(top))).toBe(false);
  });

  it("passt er, oder gehört er uns schon, ist er bezahlbar", () => {
    expect(scoutBezahlbar({ ...rahmen, restGehalt: 30, kasseFrei: 30 }, spieler(top))).toBe(true);
    expect(scoutBezahlbar({ ...rahmen, restGehalt: 0, kasseFrei: 0 }, spieler({ ...top, eigener: true }))).toBe(true);
  });
});
