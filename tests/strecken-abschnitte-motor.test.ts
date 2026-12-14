/**
 * STRECKEN-ABSCHNITTE, Motor (S1, 14.12., arena-engine/61-12 und 61-09). Das Umschlag-Feld `formatByDisciplineId.streckenAbschnitte` wirkt NUR zusammen mit der
 * Rundfahrt: ohne Rundfahrt-Satz bleibt das Zeitfahren bit-gleich, mit Satz ohne das Feld bleibt die Rundfahrt wie vorher, mit beidem laeuft sie weiter (drei Etappen,
 * Zeiten summiert). Karte, Spuren und Tore sind reine Darstellung (kein Node-Motor); in der Rechnung aendert sich nur die Startfolge (Zeitfahren: Slot 6 zuerst).
 */
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Etappe = { art: "zeitfahren" | "feld"; typ: string; gebiet: string };
type Lauf = {
  zeit: number;
  laeufer: Array<{ n: string; seite: number; zeit: number | null }>;
  rundfahrt?: { etappe: number; etappenZeiten: Array<Record<string, number>>; dauer: number[]; abschnitte?: boolean };
};
type Arena = { bahnLauf: (d: string, saat: number) => Lauf };

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const SATZ: Etappe[] = [
  { art: "feld", typ: "flach", gebiet: "frostpass" },
  { art: "zeitfahren", typ: "flach", gebiet: "moorwald" },
  { art: "feld", typ: "kopfstein", gebiet: "wuestenpfad" },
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

describe("Strecken-Abschnitte im Motor", () => {
  let ohne: Lauf;
  let nurAbschnitte: Lauf;
  let rundfahrt: Lauf;
  let beides: Lauf;
  beforeAll(async () => {
    ohne = (await oeffne()).bahnLauf("time-trial", 7);
    nurAbschnitte = (await oeffne({ streckenAbschnitte: "abschnitte" })).bahnLauf("time-trial", 7);
    rundfahrt = (await oeffne({ zeitfahrenRundfahrt: SATZ })).bahnLauf("time-trial", 7);
    beides = (await oeffne({ zeitfahrenRundfahrt: SATZ, streckenAbschnitte: "abschnitte" })).bahnLauf("time-trial", 7);
  }, 240000);

  it("ohne Rundfahrt wirkt das Feld nicht: das Zeitfahren bleibt bit-gleich", () => {
    expect(nurAbschnitte.rundfahrt).toBeUndefined();
    expect(nurAbschnitte.zeit).toBe(ohne.zeit);
    expect(nurAbschnitte.laeufer.map((l) => l.zeit)).toEqual(ohne.laeufer.map((l) => l.zeit));
  });

  it("mit Rundfahrt und Feld: drei Etappen, zwoelf Zeiten je Etappe, alle im Ziel", () => {
    expect(beides.rundfahrt).toBeTruthy();
    expect(beides.rundfahrt!.etappe).toBe(3);
    expect(beides.rundfahrt!.abschnitte).toBe(true);
    expect(rundfahrt.rundfahrt!.abschnitte).toBeUndefined();
    expect(beides.rundfahrt!.etappenZeiten).toHaveLength(2);
    expect(Object.keys(beides.rundfahrt!.etappenZeiten[0]!)).toHaveLength(12);
    expect(beides.laeufer.every((l) => l.zeit != null && l.zeit > 0)).toBe(true);
  });

  it("mit Feld ist der Weg etwa 2,1-mal so lang wie die alte Strecke: die Rennzeit waechst im selben Mass (Figuren laufen im Bild gleich schnell)", () => {
    const a = Math.min(...rundfahrt.laeufer.map((l) => l.zeit!));
    const b = Math.min(...beides.laeufer.map((l) => l.zeit!));
    expect(b / a).toBeGreaterThan(1.8);
    expect(b / a).toBeLessThan(2.4);
    const da = rundfahrt.rundfahrt!.dauer;
    const db = beides.rundfahrt!.dauer;
    expect(db.length).toBe(da.length);
    db.forEach((d, i) => expect(d / da[i]!).toBeGreaterThan(1.2));   // Zeitfahr-Etappe: der Einzelstart (12 x 2,0 s) waechst nicht mit, daher nur etwa 1,2-fach; Feld-Etappen etwa 2-fach (Saat 7: 17,9/25,9/19,5 s ohne, 36,2/32,0/39,8 s mit, mal 4,38 = Anzeigesekunden)
  });
});
