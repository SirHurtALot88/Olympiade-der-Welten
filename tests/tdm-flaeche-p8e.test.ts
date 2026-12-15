import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM-BENCHMARK P8e (15.12., docs/design/tdm-benchmark-bau-13-12.md, Abschnitt P8e): groessere Kampfflaeche im Format "Respawn".
 * Das Feld nutzt im Koerper-Modus die ganze gemalte Tiefe der Arena (y 36 bis 452 statt 105 bis 435), die Bahnen liegen weiter auseinander und die Zweikaempfe
 * wandern in das Revier ihrer Bahn; Hebel `tdmFlaeche("alt")` rechnet den Stand von P8d.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number };
type Takt = { k: Array<{ x: number; y: number; raus: boolean }>; ereignisse: Ereignis[] };
type Kaempfer = { idx: number; side: number; rolle?: string };
type Arena = {
  tdmFlaeche: (v: unknown) => unknown;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => { gefecht: { takte: Takt[]; kaempfer: Kaempfer[] } };
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}
const SAATEN = [1, 7, 22];
const nah = (r?: string) => r == null || r === "nahkampf" || r === "assassine";

/** Streuung der Nahkaempfer quer zur Front (y) je Takt, gemittelt, dazu die Grenzen aller Orte (y und x). */
function messe(A: Arena) {
  const sd: number[] = [];
  let yMin = Infinity, yMax = -Infinity, xMin = Infinity, xMax = -Infinity;
  for (const saat of SAATEN) for (const f of [1, 4]) {
    const g = A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6).gefecht;
    for (const tk of g.takte) {
      const ys: number[] = [];
      tk.k.forEach((x, i) => {
        if (x.raus) return;
        yMin = Math.min(yMin, x.y); yMax = Math.max(yMax, x.y); xMin = Math.min(xMin, x.x); xMax = Math.max(xMax, x.x);
        if (nah(g.kaempfer[i]!.rolle)) ys.push(x.y);
      });
      if (ys.length >= 4) { const m = ys.reduce((a, b) => a + b, 0) / ys.length; sd.push(Math.sqrt(ys.reduce((a, b) => a + (b - m) ** 2, 0) / ys.length)); }
    }
  }
  return { streuung: sd.reduce((a, b) => a + b, 0) / Math.max(1, sd.length), takte: sd.length, yMin, yMax, xMin, xMax };
}

describe("TDM Kampfflaeche (P8e): groesseres Feld, verteilte Zweikaempfe", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Mit der groesseren Flaeche liegen die Nahkaempfer quer zur Front mindestens 25 % weiter auseinander als im Stand von P8d", () => {
    const neu = messe(A);
    const vorher = A.tdmFlaeche("alt");
    let alt;
    try { alt = messe(A); } finally { A.tdmFlaeche(vorher ?? null); }
    expect(neu.takte).toBeGreaterThan(200);
    expect(alt.takte).toBeGreaterThan(200);
    expect(neu.streuung).toBeGreaterThan(alt.streuung * 1.25);
  }, 240_000);

  it("Niemand verlaesst das Feld: y von 36 bis 452 (alt: 105 bis 435), x von 60 bis 1180", () => {
    const neu = messe(A);
    expect(neu.yMin).toBeGreaterThanOrEqual(36);
    expect(neu.yMax).toBeLessThanOrEqual(452);
    expect(neu.xMin).toBeGreaterThanOrEqual(60);
    expect(neu.xMax).toBeLessThanOrEqual(1180);
    const vorher = A.tdmFlaeche("alt");
    try {
      const alt = messe(A);
      expect(alt.yMin).toBeGreaterThanOrEqual(105);
      expect(alt.yMax).toBeLessThanOrEqual(435);
    } finally { A.tdmFlaeche(vorher ?? null); }
  }, 240_000);

  it("Harte Regel: Nahkampf-Treffer nur bei echter Naehe (Abstand am Takt-Ende hoechstens 88 Punkte, 2 m); im Stand von P8d gab es viele darueber", () => {
    const zaehle = () => {
      let treffer = 0, ueber = 0, max = 0;
      for (const saat of SAATEN) for (const f of [0, 1, 3]) {
        const g = A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6).gefecht;
        for (const tk of g.takte) for (const e of tk.ereignisse) {
          if ((e.typ !== "treffer" && e.typ !== "schwachstelle") || e.wer == null || e.ziel == null || !nah(g.kaempfer[e.wer]!.rolle)) continue;
          const a = tk.k[e.wer]!, z = tk.k[e.ziel]!, d = Math.hypot(a.x - z.x, a.y - z.y);
          treffer += 1; if (d > 88) ueber += 1; max = Math.max(max, d);
        }
      }
      return { treffer, ueber, max };
    };
    const neu = zaehle();
    const vorher = A.tdmFlaeche("alt");
    let alt;
    try { alt = zaehle(); } finally { A.tdmFlaeche(vorher ?? null); }
    expect(neu.treffer).toBeGreaterThan(500);
    expect(neu.ueber).toBe(0);
    expect(neu.max).toBeLessThanOrEqual(88);
    expect(alt.ueber).toBeGreaterThan(0);
  }, 240_000);

  it("Rueckweg: tdmFlaeche(\"alt\") und tdmFlaeche(null) lassen sich umschalten und geben den vorherigen Stand zurueck", () => {
    expect(A.tdmFlaeche("alt")).toBeNull();
    expect(A.tdmFlaeche(null)).toBe("alt");
    expect(A.tdmFlaeche(null)).toBeNull();
  });
});
