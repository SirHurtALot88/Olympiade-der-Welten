import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { MATRIX_TAUSCH_JE_STAND } from "@/lib/player-generator/matrix-stand";
import { officialDisciplineWeightTable } from "@/lib/player-generator/official-discipline-weights";

/**
 * I-SPY RHO SYMMETRISCH (07.12., docs/design/i-spy-rho-sym-07-12.md): Knack-Tempo mit Allround-Kompetenz KOMBINIEREN
 * (exakt die Matrixgewichte) und Exponent 2,75, nur unter der Dauer-Regel "neu2". Waechter:
 * (1) KOMBINIEREN = Matrixzeile, (2) "alt"/"neu" rechnen unabhaengig von den neuen Werten (gebuchte Spieltage bleiben),
 * (3) rho je Spiel mit symmetrischer Aufstellung (Gast sortiert) ueber der Mindestschranke 0,75.
 */
const WURZEL = process.cwd();
const MOCKUPS = path.resolve(WURZEL, "public", "mockups");

type Spiel = { teilnehmer: Array<{ n: string; seite: number; eig: number; wert: number }> };
type Arena = {
  ispyParameter: (neu?: unknown) => { v2: Record<string, unknown> };
  ispyProbe: (saat: number) => { teilnehmer: Array<{ n: string; summe: number }> } | null;
  kaderSetzen: (k: { heim?: unknown[]; gast?: unknown[] }) => void;
  disziplinProbe: (d: string, o: Record<string, unknown>) => { spiele?: Spiel[]; varianten?: Array<{ spiele: Spiel[] }> };
};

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

function spearman(paare: Array<{ eig: number; wert: number }>) {
  const n = paare.length;
  const rang = (key: "eig" | "wert") => {
    const s = paare.map((p, i) => ({ i, v: p[key] })).sort((a, b) => b.v - a.v);
    const r = new Array<number>(n);
    let k = 0;
    while (k < n) {
      let j = k;
      while (j + 1 < n && s[j + 1]!.v === s[k]!.v) j += 1;
      for (let m = k; m <= j; m += 1) r[s[m]!.i] = (k + j) / 2 + 1;
      k = j + 1;
    }
    return r;
  };
  const a = rang("eig");
  const b = rang("wert");
  const ma = a.reduce((x, y) => x + y, 0) / n;
  const mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0, sa = 0, sb = 0;
  for (let i = 0; i < n; i += 1) {
    sab += (a[i]! - ma) * (b[i]! - mb);
    sa += (a[i]! - ma) ** 2;
    sb += (b[i]! - mb) ** 2;
  }
  return sab / Math.sqrt(sa * sb || 1);
}

const ALT_WERTE = { tempoMischung: 0.4, tempoExp: 1.3, kombi: 0, kombiSchluessel: 0 };
const NEU_WERTE = { tempoMischung: 0.8, tempoExp: 2.75, kombi: 1, kombiSchluessel: 1 };

describe("I-Spy rho symmetrisch (07.12.)", () => {
  it("KOMBINIEREN traegt exakt die Matrixgewichte von I-Spy (offiziell und Stand max30)", () => {
    const text = readFileSync(path.join(WURZEL, "arena-engine", "40-10-ispy-art.js"), "utf8");
    // Zwei Fassungen: `rezeptMax30` (zuerst) folgt dem Matrix-Stand max30, die Grundfassung der offiziellen Matrix.
    const zeilen = [...text.matchAll(/KOMBINIEREN:\s*\{([^}]*)\}/g)].map((t) =>
      Object.fromEntries(t[1]!.split(",").map((x) => x.split(":").map((y) => y.trim())).map(([k, v]) => [k, Number(v)])),
    );
    expect(zeilen).toHaveLength(2);
    const matrix: Record<string, number> = {};
    for (const [attr, zeileM] of Object.entries(officialDisciplineWeightTable)) {
      const g = (zeileM as Record<string, number>)["i-spy"];
      if (g) matrix[attr] = g;
    }
    const max30: Record<string, number> = { ...matrix };
    for (const [attr, delta] of Object.entries(MATRIX_TAUSCH_JE_STAND.max30["i-spy"]!)) max30[attr] = (max30[attr] ?? 0) + (delta as number);
    expect(zeilen).toEqual([max30, matrix]);
  });

  it("die neuen Werte sind die Vorgabe", async () => {
    const A = await oeffne();
    const v2 = A.ispyParameter().v2;
    for (const [k, v] of Object.entries(NEU_WERTE)) expect(v2[k], k).toBe(v);
  });

  it("Regel alt und neu rechnen unabhaengig von den neuen Knack-Werten, neu2 nicht", async () => {
    const summen = async (umschlag: Record<string, unknown>, werte: Record<string, number>) => {
      const A = await oeffne(umschlag);
      A.ispyParameter({ v2: werte });
      return [1337, 9256].map((s) => A.ispyProbe(s)!.teilnehmer.map((t) => t.summe));
    };
    for (const regel of ["alt", "neu"]) {
      expect(await summen({ dauer: regel }, NEU_WERTE), regel).toEqual(await summen({ dauer: regel }, { ...NEU_WERTE, tempoExp: 4, kombi: 0 }));
    }
    expect(await summen({ dauer: "neu2" }, NEU_WERTE)).not.toEqual(await summen({ dauer: "neu2" }, ALT_WERTE));
  });

  it("rho je Spiel mit symmetrischer Aufstellung bleibt ueber 0,75", async () => {
    const datei = JSON.parse(readFileSync(path.join(WURZEL, "data", "generated", "kaderfamilie-live-save.json"), "utf8")) as {
      varianten: Array<{ heim: Array<{ d?: Record<string, number> }>; gast: Array<{ d?: Record<string, number> }> }>;
    };
    const wertVon = (p: { d?: Record<string, number> }) => (p.d && p.d["i-spy"]) || 0;
    const familie = datei.varianten.map((v) => ({ ...v, gast: [...v.gast].sort((a, b) => wertVon(b) - wertVon(a)) }));
    const A = await oeffne();
    const jePaarung = familie.map((v) => {
      const x = A.disziplinProbe("i-spy", { n: 24, kaderFamilie: [v], jeSeite: 6 });
      const spiele = x.varianten ? x.varianten[0]!.spiele : x.spiele!;
      return spiele.reduce((s, sp) => s + spearman(sp.teilnehmer), 0) / spiele.length;
    }).sort((a, b) => a - b);
    const median = jePaarung[Math.floor(jePaarung.length / 2)]!;
    expect(median).toBeGreaterThanOrEqual(0.75);
  }, 120_000);
});
