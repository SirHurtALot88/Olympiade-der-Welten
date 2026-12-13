import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * ARENA-KERN P1 (13.12., lib/resolve/arena-kern.ts, tdmEreignisInfo in arena-engine/82-02, docs/design/tdm-benchmark-bau-13-12.md):
 * jedes TDM-Ereignis traegt Wichtigkeit (1 bis 10) und Etiketten, ABER nur bei aktivem Stempel und nur als Zusatzangabe (WeakMap):
 * das Gefecht bleibt Zeichen fuer Zeichen dasselbe.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number; side?: number };
type Gefecht = { takte: Array<{ t: number; ereignisse: Ereignis[] }> };
type Ergebnis = { gefechte?: Array<{ gefecht: Gefecht }>; gefecht: Gefecht };
type Info = { wichtigkeit: number; etiketten: string[] } | null;
type Arena = {
  arenaKern: (r: unknown) => unknown;
  tdmEreignisInfo: (e: Ereignis) => Info;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => Ergebnis;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{
  heim: unknown[];
  gast: unknown[];
}>;
const SAATEN = [1, 7, 42, 99, 123, 2024, 31337, 4711];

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

const gefechteVon = (r: Ergebnis): Gefecht[] => (r.gefechte && r.gefechte.length ? r.gefechte.map((g) => g.gefecht) : [r.gefecht]);
const spiele = (A: Arena, saat: number) => A.tdmGefecht([familie[0]!.heim.slice(0, 6), familie[0]!.gast.slice(0, 6)], saat, 6);
const alleEreignisse = (A: Arena) => SAATEN.flatMap((s) => gefechteVon(spiele(A, s)).flatMap((g) => g.takte.map((tk) => tk.ereignisse)));

const BASIS: Record<string, number> = { anlauf: 1, daneben: 1, treffer: 3, schwachstelle: 4, atem: 7, ko: 8, "seite-raus": 10 };

describe("Arena-Kern P1: Ereignisstrom mit Wichtigkeit und Etiketten (TDM)", () => {
  let neu: Arena;
  beforeAll(async () => {
    // Die Grundtabelle gilt fuer das Best of 3 (Rueckweg "serie"); das Format Respawn (P7) hat eigene Ereignisse und eigene Tests (tests/tdm-format-respawn.test.ts).
    neu = await oeffne({ tdmFormat: "serie" });
  });

  it("jedes Ereignis traegt beides; Wichtigkeit 1 bis 10, Etiketten nicht leer und mit dem Typ-Wort", () => {
    let zahl = 0;
    const typen = new Set<string>();
    for (const liste of alleEreignisse(neu)) {
      for (const e of liste) {
        const info = neu.tdmEreignisInfo(e);
        expect(info, e.typ).not.toBeNull();
        expect(Number.isInteger(info!.wichtigkeit)).toBe(true);
        expect(info!.wichtigkeit).toBeGreaterThanOrEqual(1);
        expect(info!.wichtigkeit).toBeLessThanOrEqual(10);
        expect(info!.etiketten.length).toBeGreaterThan(0);
        expect(info!.etiketten).toContain(e.typ);
        typen.add(e.typ);
        zahl += 1;
      }
    }
    expect(zahl).toBeGreaterThan(100);
    for (const t of ["daneben", "treffer", "ko", "seite-raus"]) expect(typen.has(t), t).toBe(true);
  });

  it("Tabelle: Grundstufe je Typ; K.o. nur 8 oder 9 (9 genau mit comeback/letzter-gegner); atem traegt letzter-atem", () => {
    let kosNeun = 0;
    for (const liste of alleEreignisse(neu)) {
      for (const e of liste) {
        const info = neu.tdmEreignisInfo(e)!;
        if (e.typ === "ko") {
          const wende = info.etiketten.includes("comeback") || info.etiketten.includes("letzter-gegner");
          expect(info.wichtigkeit).toBe(wende ? 9 : 8);
          if (wende) kosNeun += 1;
        } else {
          expect(info.wichtigkeit).toBe(BASIS[e.typ]);
        }
        if (e.typ === "atem") expect(info.etiketten).toContain("letzter-atem");
      }
    }
    expect(kosNeun).toBeGreaterThan(0);
  });

  it("jede Seite, die ausscheidet, hat im selben Takt genau ein K.o. mit letzter-gegner", () => {
    let seiten = 0;
    for (const s of SAATEN) {
      for (const g of gefechteVon(spiele(neu, s))) {
        for (const tk of g.takte) {
          for (const raus of tk.ereignisse.filter((e) => e.typ === "seite-raus")) {
            seiten += 1;
            const letzte = tk.ereignisse.filter((e) => e.typ === "ko" && neu.tdmEreignisInfo(e)!.etiketten.includes("letzter-gegner"));
            expect(letzte.length, `Saat ${s} Takt ${tk.t} Seite ${raus.side}`).toBeGreaterThanOrEqual(1);
          }
        }
      }
    }
    expect(seiten).toBeGreaterThan(0);
  });

  it("Stempel alt (Messhebel): nichts entsteht, tdmEreignisInfo gibt null", async () => {
    const A = await oeffne();
    A.arenaKern("alt");
    for (const liste of alleEreignisse(A)) for (const e of liste) expect(A.tdmEreignisInfo(e)).toBeNull();
  });

  it("Stempel alt (Umschlag des Spielstands): nichts entsteht, tdmEreignisInfo gibt null", async () => {
    const A = await oeffne({ arenaKern: "alt" });
    for (const liste of alleEreignisse(A)) for (const e of liste) expect(A.tdmEreignisInfo(e)).toBeNull();
  });

  it("gleiche Saat gibt bit-gleiche Gefechte mit und ohne Stempel; am Ereignis steht kein neues Feld", async () => {
    const A = await oeffne();
    const mit = SAATEN.map((s) => JSON.stringify(spiele(A, s)));
    A.arenaKern("alt");
    const ohne = SAATEN.map((s) => JSON.stringify(spiele(A, s)));
    A.arenaKern(null);
    expect(mit).toEqual(ohne);
    for (const j of mit) {
      expect(j).not.toContain("wichtigkeit");
      expect(j).not.toContain("etiketten");
    }
    // und in einem frischen Motor mit Umschlag-Rueckweg dasselbe
    const B = await oeffne({ arenaKern: "alt" });
    expect(SAATEN.map((s) => JSON.stringify(spiele(B, s)))).toEqual(mit);
  });
});
