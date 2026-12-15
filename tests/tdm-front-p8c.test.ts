import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM-BENCHMARK P8c (15.12., docs/design/tdm-benchmark-bau-13-12.md, Abschnitt P8c): Front-Linie, Rueckzug, Ausweichen im Format "Respawn".
 * Wer angeschlagen ist und einen Heiler hat, zieht sich zu ihm zurueck und schlaegt dabei nicht; Fernkaempfer/Magier (und untaetige Heiler) weichen
 * einem Nahkaempfer aus, der ihnen zu nah kommt; Heiler bleiben hinter der eigenen Front; Hebel `tdmFront("alt")` rechnet den Stand von P8b.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number };
type Figur = { x: number; y: number; stand: number; raus: boolean };
type Takt = { t: number; ereignisse: Ereignis[]; k: Figur[] };
type Kaempfer = { idx: number; side: number; rolle?: string; stand0: number };
type Ergebnis = { gefecht: { takte: Takt[]; kaempfer: Kaempfer[] } };
type Arena = {
  tdmFront: (v: unknown) => unknown;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => Ergebnis;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{
  heim: unknown[];
  gast: unknown[];
}>;

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}
const spiele = (A: Arena, saat: number, f: number) => A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6).gefecht;
const SAATEN = [1, 7, 22, 42];
const FERN = new Set(["fernkampf", "magie", "heiler"]);

describe("TDM Front (P8c): Rueckzug, Ausweichen, Heiler hinter der Front", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Rueckzug: nur zu einem Heiler der eigenen Seite, und wer sich zurueckzieht, schlaegt in dem Takt nicht", () => {
    let n = 0;
    for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) {
      const g = spiele(A, saat, f);
      for (const tk of g.takte) {
        for (const e of tk.ereignisse) {
          if (e.typ !== "rueckzug") continue;
          n += 1;
          const W = g.kaempfer[e.wer!]!, H = g.kaempfer[e.ziel!]!;
          expect(H.rolle).toBe("heiler");
          expect(H.side).toBe(W.side);
          expect(W.rolle).not.toBe("heiler");
          expect(tk.ereignisse.some((x) => x.wer === e.wer && ["treffer", "schwachstelle", "daneben", "anlauf", "heilen"].includes(x.typ)), `Saat ${saat} Takt ${tk.t}`).toBe(false);
        }
      }
    }
    expect(n).toBeGreaterThan(0);
  }, 120_000);

  it("Ausweichen: Fernkaempfer, Magier oder Heiler vor einem gegnerischen Nahkaempfer, und kein Schlag in dem Takt", () => {
    let n = 0;
    for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) {
      const g = spiele(A, saat, f);
      for (const tk of g.takte) for (const e of tk.ereignisse) {
        if (e.typ !== "ausweichen") continue;
        n += 1;
        const W = g.kaempfer[e.wer!]!, E = g.kaempfer[e.ziel!]!;
        expect(FERN.has(W.rolle!)).toBe(true);
        expect(E.side).not.toBe(W.side);
        expect(["nahkampf", "assassine", undefined]).toContain(E.rolle);
        expect(tk.ereignisse.some((x) => x.wer === e.wer && ["treffer", "schwachstelle", "daneben", "anlauf"].includes(x.typ)), `Saat ${saat} Takt ${tk.t}`).toBe(false);
      }
    }
    expect(n).toBeGreaterThan(0);
  }, 120_000);

  it("Heiler stehen im Mittel deutlich hinter dem Schwerpunkt der eigenen Nahkaempfer (Kaderfamilie mit zwei Heilern)", () => {
    const abst: number[] = [];
    for (const saat of SAATEN) {
      const g = spiele(A, saat, 3);
      for (const tk of g.takte) {
        for (const H of g.kaempfer.filter((k) => k.rolle === "heiler")) {
          const nah = g.kaempfer.filter((k) => k.side === H.side && (k.rolle === "nahkampf" || k.rolle == null) && !tk.k[k.idx]!.raus);
          if (nah.length < 2 || tk.k[H.idx]!.raus) continue;
          const cx = nah.reduce((s, k) => s + tk.k[k.idx]!.x, 0) / nah.length;
          abst.push((cx - tk.k[H.idx]!.x) * (H.side % 2 === 0 ? 1 : -1));
        }
      }
    }
    expect(abst.length).toBeGreaterThan(50);
    expect(abst.reduce((a, b) => a + b, 0) / abst.length).toBeGreaterThan(110);
  }, 120_000);

  it("Rueckweg: tdmFront(\"alt\") rechnet ohne Rueckzug und Ausweichen (Stand von P8b)", () => {
    const vorher = A.tdmFront("alt");
    try {
      for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) {
        const g = spiele(A, saat, f);
        for (const tk of g.takte) for (const e of tk.ereignisse) expect(["rueckzug", "ausweichen"]).not.toContain(e.typ);
      }
    } finally {
      A.tdmFront(vorher ?? null);
    }
  }, 120_000);
});
