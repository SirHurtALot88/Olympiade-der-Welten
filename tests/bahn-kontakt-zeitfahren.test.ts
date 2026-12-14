import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";

import { afterEach, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { bahnKontaktAktivFuer, stempleBahnKontakt } from "@/lib/resolve/bahn-kontakt";

/**
 * BAHN-KONTAKT im Zeitfahren (H4b, 13.12.): Stempel im Umschlag, Rueckweg bit-gleich, Tackel-Wiedereinstieg, Lava-Sturz, Support.
 *  1. Umschlag: "neu" reist als `bahnKontakt` mit, "alt" und Notbremse lassen den Schluessel weg (Umschlag byte-gleich).
 *  2. Rueckweg: ohne Kontakt ("alt") rechnet das Zeitfahren wie vorher, mit Kontakt ("neu") erscheinen Begegnungen.
 *  3. Rausschub: der Getackelte bleibt waehrend der Sperre an seinem Ausgangspunkt und laeuft erst dann weiter (Wiedereinstieg am Ausgangspunkt).
 *  4. Sturz: Wiedereinstieg am Brueckenkopf nach 2,5 s Anzeigezeit.
 *  5. Support: mit Hilfe ist die Sperre kuerzer und der Helfer bekommt Zeitgewinn gutgeschrieben.
 *  6. ECHTE NAEHE (Chris, 13.12.): jede Interaktion (Tackle, Sturz, Platz, Tuer, Anschieben, Hilfe) nur, wenn beide Figuren hoechstens 1,4 Weltmeter
 *     (unter einer Koerperlaenge) auseinander sind -- in der echten Regel UND mit den Messhebeln qa/qa1/qa2/qa3.
 */
type Probe = {
  modus: string; pos0: number; begonnen: boolean; posMin: number; posMax: number; schritte: number; einstieg: number | null; brueckenkopf: number;
  dauerSim: number; helferSupSim: number; dehnung: number; supRangliste: number; stand: { rausschub: number; stuerze: number; hilfen: number };
};
type Arena = {
  bahnKontakt: (r: unknown) => unknown;
  bahnKontaktStand: () => { an: boolean; begegnungen: number; log: Array<{ art: string; abstandM: number }> };
  bahnKontaktProbe: (modus: string, saat: number) => Probe;
  spieleBahn: (d: string, saat: number) => unknown;
};
const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const h = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 12);

async function oeffne(): Promise<Arena> {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  vm.runInContext("1", kontext.fenster);
  return kontext.fenster.__arena as Arena;
}

function spielstand(gebucht: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: gebucht.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

const ENV = ["OLY_BAHN_KONTAKT", "NEXT_PUBLIC_OLY_BAHN_KONTAKT"] as const;
afterEach(() => {
  for (const n of ENV) delete process.env[n];
});

describe("bahn-kontakt im Zeitfahren", () => {
  it("Umschlag: neu reist mit, alt und Notbremse nicht", () => {
    const gs = stempleBahnKontakt(spielstand());
    expect(arenaFormatByDisciplineId(gs as never, "md-1", "time-trial")).toMatchObject({ bahnKontakt: "neu" });
    expect(arenaFormatByDisciplineId(gs as never, "md-1", "alle")).toMatchObject({ bahnKontakt: "neu" });
    expect(arenaFormatByDisciplineId(gs as never, "md-1", "spurt")).not.toHaveProperty("bahnKontakt");
    process.env.OLY_BAHN_KONTAKT = "aus-sofort";
    expect(bahnKontaktAktivFuer(gs as never, "md-1")).toBe(false);
    expect(arenaFormatByDisciplineId(gs as never, "md-1", "time-trial")).not.toHaveProperty("bahnKontakt");
  });

  it("Rueckweg: alt ohne Begegnungen und ohne Aenderung am Ergebnis, neu mit Begegnungen", async () => {
    const A = await oeffne();
    A.bahnKontakt("alt");
    const alt = h(A.spieleBahn("time-trial", 7));
    expect(A.bahnKontaktStand().an).toBe(false);
    expect(A.bahnKontaktStand().begegnungen).toBe(0);
    A.bahnKontakt(null);
    expect(h(A.spieleBahn("time-trial", 7))).toBe(alt);
    A.bahnKontakt("neu");
    let begegnungen = 0;
    for (const saat of [7, 8, 9]) {
      A.spieleBahn("time-trial", saat);
      begegnungen += A.bahnKontaktStand().begegnungen;
    }
    expect(begegnungen).toBeGreaterThan(5);
  });

  it("Rausschub: bleibt am Ausgangspunkt, Wiedereinstieg dort", async () => {
    const A = await oeffne();
    const r = A.bahnKontaktProbe("raus", 1337);
    expect(r.begonnen).toBe(true);
    expect(r.posMax - r.posMin).toBe(0);
    expect(r.posMin).toBeCloseTo(r.pos0, 6);
    expect(r.einstieg).not.toBeNull();
    expect(r.einstieg! - r.pos0).toBeLessThan(0.004);
    expect(r.einstieg! - r.pos0).toBeGreaterThanOrEqual(0);
    expect(r.stand.rausschub).toBeGreaterThan(0);
  });

  it("Sturz: Wiedereinstieg am Brueckenkopf nach 2,5 s", async () => {
    const A = await oeffne();
    const r = A.bahnKontaktProbe("sturz", 1337);
    expect(r.stand.stuerze).toBeGreaterThan(0);
    expect(r.einstieg).not.toBeNull();
    expect(Math.abs(r.einstieg! - r.brueckenkopf)).toBeLessThan(0.004);
    expect(r.dehnung).toBeGreaterThan(1);
    expect(r.dauerSim * r.dehnung).toBeCloseTo(2.5, 1);
  });

  it("Support: Hilfe kuerzt die Sperre und schreibt dem Helfer Zeitgewinn gut", async () => {
    const A = await oeffne();
    const ohne = A.bahnKontaktProbe("raus", 1337);
    const mit = A.bahnKontaktProbe("hilfe", 1337);
    expect(mit.stand.hilfen).toBeGreaterThan(0);
    expect(mit.schritte).toBeLessThan(ohne.schritte);
    expect(mit.helferSupSim).toBeGreaterThan(0);
    expect(ohne.helferSupSim).toBe(0);
    // Die Gutschrift kommt in der Wertung an: bahnRangliste() gibt dem Helfer mit Kontakt mehr Punkte als ohne, ohne Hilfe aendert sich nichts.
    expect(mit.supRangliste).toBeGreaterThan(0);
    expect(ohne.supRangliste).toBe(0);
  });

  it("Echte Naehe: jede Begegnung hoechstens 1,4 m auseinander, auch mit den Messhebeln qa, qa1, qa2, qa3", async () => {
    const A = await oeffne();
    const MAX_M = 1.4 + 1e-6;
    for (const hebel of ["neu", "qa", "qa1", "qa2", "qa3"]) {
      A.bahnKontakt(hebel);
      let eintraege = 0;
      let weitesterM = 0;
      for (const saat of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
        A.spieleBahn("time-trial", saat);
        for (const e of A.bahnKontaktStand().log) {
          eintraege += 1;
          weitesterM = Math.max(weitesterM, e.abstandM);
        }
      }
      expect(weitesterM, `Hebel ${hebel}`).toBeLessThanOrEqual(MAX_M);
      if (hebel !== "neu") expect(eintraege, `Hebel ${hebel} liefert Ereignisse`).toBeGreaterThan(5);
    }
    A.bahnKontakt(null);
  });

  it("Echte Naehe: ein Helfer etwa 1 m neben dem Opfer hilft (Probe)", async () => {
    const A = await oeffne();
    expect(A.bahnKontaktProbe("hilfe", 1337).stand.hilfen).toBeGreaterThan(0);
  });
});
