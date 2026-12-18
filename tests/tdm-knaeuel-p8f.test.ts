import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM-BENCHMARK P8f (18.12., Benchmark-Runde 1, Befund M10 "Knaeuel in der Mitte, Heiler mittendrin"): Rollen-Abstaende in ALLEN Phasen des Respawn-Formats.
 * Zielwahl wertet ein Ziel mitten im Pulk ab, Verbuendete halten mehr Luft, Heiler stehen weiter auseinander und weichen frueher aus, die Zweikaempfe liegen
 * auf einer breiteren schraegen Linie. Hebel `tdmKnaeuel("alt")` rechnet den Stand von P8e Zeichen fuer Zeichen.
 */
type Takt = { k: Array<{ x: number; y: number; raus: boolean }> };
type Kaempfer = { idx: number; side: number; rolle?: string };
type Arena = {
  tdmKnaeuel: (v: unknown) => unknown;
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
const FAMILIEN = [1, 3, 4];
const SPAET = 60; // Takt 60 = 150 s von 240 s (2,5 s je Takt)
const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Haufenanteil (eine Figur mit mindestens vier anderen unter 100 Punkten) und Anteil der Heiler im Pulk, nur ab Takt `ab`; dazu die Grenzen aller Orte. */
function messe(A: Arena, ab: number) {
  let figuren = 0, haufen = 0, heiler = 0, heilerPulk = 0, xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  for (const saat of SAATEN) for (const f of FAMILIEN) {
    const g = A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6).gefecht;
    g.takte.forEach((tk, ti) => {
      const steht = tk.k.map((x, i) => ({ ...x, rolle: g.kaempfer[i]!.rolle })).filter((x) => !x.raus);
      for (const x of steht) { xMin = Math.min(xMin, x.x); xMax = Math.max(xMax, x.x); yMin = Math.min(yMin, x.y); yMax = Math.max(yMax, x.y); }
      if (ti < ab) return;
      for (const x of steht) {
        const pulk = steht.filter((q) => q !== x && d(x, q) < 100).length >= 4;
        figuren += 1; if (pulk) haufen += 1;
        if (x.rolle === "heiler") { heiler += 1; if (pulk) heilerPulk += 1; }
      }
    });
  }
  return { figuren, haufen: haufen / Math.max(1, figuren), heiler, heilerPulk: heilerPulk / Math.max(1, heiler), xMin, xMax, yMin, yMax };
}

describe("TDM Knaeuel (P8f): Rollen-Abstaende in allen Phasen", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Spaetphase (ab 150 s): der Haufenanteil sinkt gegenueber P8e um mindestens ein Drittel, Heiler stehen selten im Pulk", () => {
    const neu = messe(A, SPAET);
    const vorher = A.tdmKnaeuel("alt");
    let alt;
    try { alt = messe(A, SPAET); } finally { A.tdmKnaeuel(vorher ?? null); }
    expect(neu.figuren).toBeGreaterThan(500);
    expect(alt.figuren).toBeGreaterThan(500);
    expect(neu.haufen).toBeLessThan(alt.haufen * 0.67);
    expect(neu.heiler).toBeGreaterThan(30);
    expect(neu.heilerPulk).toBeLessThan(0.1);
  }, 240_000);

  it("Niemand verlaesst das Feld (y 36 bis 452, x 60 bis 1180), auch mit der breiteren Linie der Zweikaempfe", () => {
    const neu = messe(A, 0);
    expect(neu.yMin).toBeGreaterThanOrEqual(36);
    expect(neu.yMax).toBeLessThanOrEqual(452);
    expect(neu.xMin).toBeGreaterThanOrEqual(60);
    expect(neu.xMax).toBeLessThanOrEqual(1180);
  }, 240_000);

  it("Rueckweg: tdmKnaeuel(\"alt\") und tdmKnaeuel(null) lassen sich umschalten und geben den vorherigen Stand zurueck", () => {
    expect(A.tdmKnaeuel("alt")).toBeNull();
    expect(A.tdmKnaeuel(null)).toBe("alt");
    expect(A.tdmKnaeuel(null)).toBeNull();
  });
});
