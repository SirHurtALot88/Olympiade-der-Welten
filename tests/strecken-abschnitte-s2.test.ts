/**
 * STRECKEN-ABSCHNITTE S2 (14.12., arena-engine/61-13): Untergrund (Schnee, Eis), Engstellen und Tackle im Frostpass, nur mit dem Stempel `streckenAbschnitte` UND der Rundfahrt.
 * Geprueft werden die Spannen aus der Saat (keine festen Zahlen), die Eis-Regel (je Laeufer hoechstens ein Sturz je Eisflaeche), die Naehe des Tackles (Rechnung <= 1,4 m),
 * Determinismus je Saat, dass andere Gebiete unberuehrt bleiben und dass die Rundfahrt-Dauer weiter bei etwa 6:22 liegt.
 */
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Etappe = { art: "zeitfahren" | "feld"; typ: string; gebiet: string };
type Stat = {
  etappe: number;
  art: string;
  abschnitte: number;
  engstellen: number;
  nadeloehre: number;
  ueberholstellen: number;
  schneeStuecke: number;
  eisFlaechen: number;
  anteilSchnee: number;
  anteilEis: number;
  anteilSchmal: number;
  staus: number;
  tackleVersuche: number;
  tackleOk: number;
  abprall: number;
  stuerze: number;
  ausrutscher: number;
  tackleMaxM: number;
};
type Lauf = {
  zeit: number;
  laeufer: Array<{ n: string; seite: number; zeit: number | null }>;
  rundfahrt?: { dauer: number[] };
  abschnitteStand?: { an: boolean; gebiet: string; etappen: Stat[] };
};
type Arena = { bahnLauf: (d: string, saat: number) => Lauf };

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const FROST: Etappe[] = [
  { art: "feld", typ: "flach", gebiet: "frostpass" },
  { art: "zeitfahren", typ: "flach", gebiet: "frostpass" },
  { art: "feld", typ: "bergig", gebiet: "frostpass" },
];
const ANDERE: Etappe[] = FROST.map((e) => ({ ...e, gebiet: "kueste" }));   // Gebiet ohne Abschnitte (Platzhalter-Welt)
const MOOR: Etappe[] = FROST.map((e) => ({ ...e, gebiet: "moorwald" }));
const HOELLE: Etappe[] = FROST.map((e) => ({ ...e, gebiet: "hoellenschlund" }));
const WUESTE: Etappe[] = FROST.map((e) => ({ ...e, gebiet: "wuestenpfad" }));   // S3 (15.12.): Wüstenpfad hat die gleichen Abschnitte mit Sand und Schotter
const SAATEN = [7, 11, 23];

async function oeffne(umschlag: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: umschlag });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 400 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}
const mitStempel = (satz: Etappe[]) => ({ zeitfahrenRundfahrt: satz, streckenAbschnitte: "abschnitte", bahnKontakt: "neu" });

describe.each([
  ["Frostpass", FROST],
  ["Wüstenpfad", WUESTE],
  ["Moorwald", MOOR],
  ["Höllenschlund", HOELLE],
] as Array<[string, Etappe[]]>)("Strecken-Abschnitte S2/S3: %s", (_name, SATZ) => {
  const laeufe = new Map<number, Lauf>();
  let wieder: Lauf;
  let moor: Lauf;
  let ohneStempel: Lauf;
  beforeAll(async () => {
    for (const saat of SAATEN) laeufe.set(saat, (await oeffne(mitStempel(SATZ))).bahnLauf("time-trial", saat));
    wieder = (await oeffne(mitStempel(SATZ))).bahnLauf("time-trial", SAATEN[0]!);
    moor = (await oeffne(mitStempel(ANDERE))).bahnLauf("time-trial", 7);
    ohneStempel = (await oeffne({ zeitfahrenRundfahrt: SATZ, bahnKontakt: "neu" })).bahnLauf("time-trial", 7);
  }, 280000);

  it("liefert je Etappe einen Stand mit Abschnitten aus der Saat (Spannen, keine festen Zahlen)", () => {
    const anzahl = new Set<number>();
    for (const lauf of laeufe.values()) {
      const e = lauf.abschnitteStand!.etappen;
      expect(e).toHaveLength(3);
      for (const s of e) {
        expect(s.abschnitte).toBeGreaterThanOrEqual(12);   // Konzept: 12 bis 16 Abschnitte je Etappe (PM-Sichtung 15.12.)
        expect(s.abschnitte).toBeLessThanOrEqual(16);
        anzahl.add(s.abschnitte);
        expect(s.engstellen + s.nadeloehre).toBeLessThanOrEqual(s.art === "feld" ? 4 : 1);
        expect(s.nadeloehre).toBeLessThanOrEqual(1);
        expect(s.eisFlaechen).toBeLessThanOrEqual(s.art === "feld" ? 3 : 1);
        expect(s.anteilSchnee).toBeGreaterThan(0.25);
        expect(s.anteilSchnee).toBeLessThan(0.5);
        expect(s.anteilEis).toBeLessThanOrEqual(0.05 * s.eisFlaechen + 0.001);
        expect(s.anteilSchmal).toBeLessThan(0.15);
      }
    }
    expect(anzahl.size).toBeGreaterThan(1);   // die Zahl schwankt von Saat zu Saat
  });

  it("Tackle nur bei echter Naehe (Rechnung <= 1,4 m) und jeder Versuch endet als Erfolg oder Abprall", () => {
    for (const lauf of laeufe.values()) {
      for (const s of lauf.abschnitteStand!.etappen) {
        expect(s.tackleOk + s.abprall).toBe(s.tackleVersuche);
        expect(s.tackleMaxM).toBeLessThanOrEqual(1.4);
        if (s.engstellen + s.nadeloehre === 0) expect(s.tackleVersuche).toBe(0);
      }
    }
  });

  it("Eis: je Laeufer hoechstens ein Sturz je Flaeche, ohne Eisflaeche keiner", () => {
    for (const lauf of laeufe.values()) {
      for (const s of lauf.abschnitteStand!.etappen) {
        expect(s.stuerze).toBeLessThanOrEqual(12 * s.eisFlaechen);
        expect(s.ausrutscher).toBeLessThanOrEqual(12 * s.eisFlaechen);
        if (s.eisFlaechen === 0) expect(s.stuerze + s.ausrutscher).toBe(0);
      }
    }
  });

  it("ist je Saat deterministisch", () => {
    const erst = laeufe.get(SAATEN[0]!)!;
    expect(wieder.abschnitteStand).toEqual(erst.abschnitteStand);
    expect(wieder.laeufer.map((l) => l.zeit)).toEqual(erst.laeufer.map((l) => l.zeit));
  });

  it("andere Gebiete und ohne Stempel: keine Abschnitte, Rechnung wie vorher", () => {
    expect(moor.abschnitteStand).toBeUndefined();
    expect(ohneStempel.abschnitteStand).toBeUndefined();
  });

  it("die Rundfahrt bleibt bei etwa 6:22 (Feld 2:30 und 2:40, Zeitfahren 1:00, zwei Tafeln)", () => {
    for (const lauf of laeufe.values()) {
      const d = lauf.rundfahrt!.dauer.map((x) => x * 4.38);
      expect(d[0]!).toBeGreaterThan(140);
      expect(d[0]!).toBeLessThan(175);
      expect(d[1]!).toBeGreaterThan(52);
      expect(d[1]!).toBeLessThan(70);
      expect(d[2]!).toBeGreaterThan(150);
      expect(d[2]!).toBeLessThan(180);
      const gesamt = d.reduce((a, b) => a + b, 0) + 12;
      expect(gesamt).toBeGreaterThan(370);
      expect(gesamt).toBeLessThan(410);
    }
  });
});
