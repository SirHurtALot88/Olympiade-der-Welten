/**
 * ZEITFAHREN-RUNDFAHRT, Motor (R1, 14.12., arena-engine/61-12). Mit dem Umschlag `formatByDisciplineId.zeitfahrenRundfahrt` fahren die zwoelf Laeufer drei
 * Etappen nacheinander im selben Spiel; die Zeiten werden summiert, die Wertung laeuft auf der Gesamtzeit. Ohne Umschlag bleibt das Zeitfahren wie vorher.
 */
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Etappe = { art: "zeitfahren" | "feld"; typ: string; gebiet: string };
type Lauf = {
  zeit: number;
  seiten: [number, number];
  laeufer: Array<{ n: string; seite: number; zeit: number | null; punkte: number | null; platz: number }>;
  rundfahrt?: { etappe: number; von: number; satz: Etappe[]; etappenZeiten: Array<Record<string, number>>; vorher: Record<string, number>; dauer: number[]; strecke: { regel: string; faktor: number; startAbstand: number } | null };
};
type Arena = { bahnLauf: (d: string, saat: number) => Lauf; zeitfahrenTyp: (t: unknown) => unknown; zeitfahrenRundfahrt: (s: unknown) => unknown };

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const SATZ: Etappe[] = [
  { art: "feld", typ: "kopfstein", gebiet: "moorwald" },
  { art: "zeitfahren", typ: "flach", gebiet: "frostpass" },
  { art: "feld", typ: "bergig", gebiet: "wuestenpfad" },
];

async function oeffne(umschlag?: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  if (umschlag) {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: umschlag });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  }
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

describe("Zeitfahren-Rundfahrt im Motor", () => {
  let ohne: Lauf;
  let mit: Lauf;
  let mitZwei: Lauf;
  beforeAll(async () => {
    ohne = (await oeffne()).bahnLauf("time-trial", 7);
    mit = (await oeffne({ zeitfahrenRundfahrt: SATZ })).bahnLauf("time-trial", 7);
    // Ungueltiger Satz (zwei Zeitfahren) wird ignoriert: das Zeitfahren laeuft wie ohne Umschlag.
    mitZwei = (await oeffne({ zeitfahrenRundfahrt: [SATZ[1], SATZ[1], SATZ[2]] })).bahnLauf("time-trial", 7);
  }, 120000);

  it("ohne Umschlag: einzelnes Zeitfahren, kein Rundfahrt-Block (Fingerabdruck bleibt)", () => {
    expect(ohne.rundfahrt).toBeUndefined();
    expect(mitZwei.rundfahrt).toBeUndefined();
    expect(mitZwei.zeit).toBe(ohne.zeit);
    expect(mitZwei.laeufer.map((l) => l.zeit)).toEqual(ohne.laeufer.map((l) => l.zeit));
  });

  it("drei Etappen nacheinander: Stand 3 von 3, zwei abgeschlossene Etappen mit Zeiten je Laeufer", () => {
    expect(mit.rundfahrt).toBeTruthy();
    const r = mit.rundfahrt!;
    expect(r.etappe).toBe(3);
    expect(r.von).toBe(3);
    expect(r.satz).toEqual(SATZ);
    expect(r.etappenZeiten).toHaveLength(2);
    expect(Object.keys(r.etappenZeiten[0]!)).toHaveLength(12);
    // Jede Etappe hat ihren eigenen Rennverlauf (abgeleiteter Saatwert), nicht dieselben Zeiten dreimal.
    expect(r.etappenZeiten[0]).not.toEqual(r.etappenZeiten[1]);
  });

  it("Gesamtzeit = Summe der drei Etappen; ein einzelnes Zeitfahren ist kuerzer", () => {
    const r = mit.rundfahrt!;
    for (const l of mit.laeufer) {
      const k = `${l.seite}|${l.n}`;
      const bisher = r.etappenZeiten[0]![k]! + r.etappenZeiten[1]![k]!;
      expect(r.vorher[k]).toBeCloseTo(bisher, 6);
      // Die Gesamtzeit enthaelt die zwei abgeschlossenen Etappen und eine dritte dazu.
      expect(l.zeit!).toBeGreaterThan(bisher);
    }
    // R3: die Etappen sind kuerzer als das einzelne Zeitfahren (ca. 80 bis 90 Zuschauersekunden je Etappe), die Summe der drei aber laenger als eines.
    const bestGesamt = Math.min(...mit.laeufer.map((l) => l.zeit!));
    const bestEinzel = Math.min(...ohne.laeufer.map((l) => l.zeit!));
    expect(bestGesamt).toBeGreaterThan(bestEinzel);
    expect(Math.min(...Object.values(r.etappenZeiten[0]!))).toBeLessThan(bestEinzel);
  });

  it("R3: Feld-Etappen etwa 80 bis 90 Zuschauersekunden, das Zeitfahren mit 2,0 s Einzelstart knapp 2 Minuten (Sim-Sekunden mal 4,38)", () => {
    const r = mit.rundfahrt!;
    expect(r.dauer).toHaveLength(3);
    r.dauer.forEach((d, i) => {
      const zuschau = d * 4.38;
      if (SATZ[i]!.art === "zeitfahren") {
        // zwoelf Einzelstarts im Abstand 2,0 Sim-s brauchen allein 96 Zuschauersekunden
        expect(zuschau).toBeGreaterThan(100);
        expect(zuschau).toBeLessThan(125);
      } else {
        expect(zuschau).toBeGreaterThan(72);
        expect(zuschau).toBeLessThan(98);
      }
    });
    // Die Rundfahrt zusammen (mit zwei Tafeln a 6 s) bleibt bei hoechstens etwa 5 Minuten.
    expect(r.dauer.reduce((a, d) => a + d * 4.38, 0) + 12).toBeLessThan(305);
    // Die letzte Etappe des Satzes ist eine Feld-Etappe: Massenstart, alle gleichzeitig, ohne Abstand (Chris 14.12.).
    expect(r.strecke!.regel).toBe("etappe-feld");
    expect(r.strecke!.startAbstand).toBe(0);
  });

  it("R3: ohne Rundfahrt keine Etappen-Strecke (Strecke und Fingerabdruck wie vorher)", () => {
    expect(ohne.rundfahrt).toBeUndefined();
  });

  it("die Wertung laeuft auf der Gesamtzeit: die Plaetze folgen der Summe, Punkte hoeher bei kleinerer Zeit", () => {
    const fertig = mit.laeufer.filter((l) => l.zeit != null);
    expect(fertig).toHaveLength(12);
    const nachZeit = [...fertig].sort((a, b) => a.zeit! - b.zeit!);
    expect(nachZeit.map((l) => l.n)).toEqual(fertig.map((l) => l.n));
    for (let i = 1; i < fertig.length; i += 1) expect(fertig[i - 1]!.punkte!).toBeGreaterThanOrEqual(fertig[i]!.punkte!);
  });
});
