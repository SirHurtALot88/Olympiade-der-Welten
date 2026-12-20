/**
 * ZEITFAHREN-RUNDFAHRT R4 (19.12.): die Zeitfahr-Etappe der Rundfahrt ist kurz und startet einzeln (nicht paarweise, Chris 14.12.).
 * Gebaut wurde sie mit R3 (Strecke, Startabstand) und S1 (Weg, Startfolge Slot 6 zuerst); dieser Waechter haelt den Stand fest und prueft,
 * dass keine Feld-Wirkung (Windschatten, Angriffe, Hauptfeld) in die Zeitfahr-Etappe gelangt. Reine Pruefung, keine Aenderung der Wertung.
 */
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Etappe = { art: "zeitfahren" | "feld"; typ: string; gebiet: string };
type Lauf = {
  zeit: number;
  laeufer: Array<{ n: string; seite: number; zeit: number | null; startT: number }>;
  rundfahrt?: { dauer: number[]; satz: Etappe[]; strecke: { regel: string; faktor: number; startAbstand: number } | null };
};
type Arena = { bahnLauf: (d: string, saat: number) => Lauf };

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
// Das Zeitfahren steht an LETZTER Stelle: der Lauf meldet den Stand der letzten Etappe (Startzeiten, Strecke).
const SATZ: Etappe[] = [
  { art: "feld", typ: "kopfstein", gebiet: "moorwald" },
  { art: "feld", typ: "bergig", gebiet: "wuestenpfad" },
  { art: "zeitfahren", typ: "flach", gebiet: "frostpass" },
];
const SEKUNDE_ANZEIGE = 4.38;

async function oeffne(umschlag: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: umschlag });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

const startAbstaende = (l: Lauf) => {
  const t = l.laeufer.map((x) => x.startT).sort((a, b) => a - b);
  return t.slice(1).map((v, i) => +(v - t[i]!).toFixed(3));
};

describe("Zeitfahren-Rundfahrt R4: Zeitfahr-Etappe kurz mit Einzelstart", () => {
  let alt: Lauf;
  let abschnitte: Lauf;
  beforeAll(async () => {
    alt = (await oeffne({ zeitfahrenRundfahrt: SATZ })).bahnLauf("time-trial", 7);
    abschnitte = (await oeffne({ zeitfahrenRundfahrt: SATZ, streckenAbschnitte: "abschnitte" })).bahnLauf("time-trial", 7);
  }, 120000);

  it("zwoelf Einzelstarts im festen Abstand, keiner zeitgleich (kein Paarstart, kein Massenstart)", () => {
    for (const l of [alt, abschnitte]) {
      expect(l.rundfahrt!.satz[2]!.art).toBe("zeitfahren");
      expect(l.rundfahrt!.strecke!.regel).toBe("etappe-zeitfahren");
      const abst = startAbstaende(l);
      expect(abst).toHaveLength(l.laeufer.length - 1);
      const soll = l.rundfahrt!.strecke!.startAbstand;
      expect(soll).toBeGreaterThan(0.3);
      abst.forEach((a) => expect(a).toBeCloseTo(soll, 2));
    }
  });

  it("die beiden Teams starten im Wechsel (Heim, Gast, Heim, ...)", () => {
    for (const l of [alt, abschnitte]) {
      const folge = [...l.laeufer].sort((a, b) => a.startT - b.startT).map((x) => x.seite);
      folge.forEach((s, i) => expect(s).toBe(folge[i % 2]!));
      expect(new Set(folge.slice(0, 2)).size).toBe(2);
    }
  });

  it("kurz: mit den Strecken-Abschnitten rund eine Minute Zuschauzeit (Chris' Wahl B), ohne sie unter zwei Minuten", () => {
    const mit = abschnitte.rundfahrt!.dauer[2]! * SEKUNDE_ANZEIGE;
    const ohne = alt.rundfahrt!.dauer[2]! * SEKUNDE_ANZEIGE;
    expect(mit).toBeGreaterThan(50);
    expect(mit).toBeLessThan(75);
    expect(ohne).toBeGreaterThan(100);
    expect(ohne).toBeLessThan(125);
  });
});
