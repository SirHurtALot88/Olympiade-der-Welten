import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM-BENCHMARK P9 (15.12., docs/design/tdm-benchmark-bau-13-12.md, Abschnitt P9): Hindernisse und Fallen im Format "Respawn".
 * Zwei Pappwaende (je drei Pappen, bricht nach Schaden, dann Durchgang) und eine Stachelfalle in der Mitte (feste Uhr, Vorwarnung, trifft alle).
 * Hebel `tdmHindernis("alt")` rechnet den Stand von P8e.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number; wand?: number; seg?: number; hp?: number; x?: number; y?: number };
type Takt = { t: number; k: Array<{ x: number; y: number; raus: boolean; stand: number }>; ereignisse: Ereignis[] };
type Hind = { l: number; dick: number; seg: number; hp0: number; waende: Array<{ x: number; y: number }>; falle: { x: number; y: number; rx: number; ry: number; periode: number; phase: number } };
type Gefecht = { takte: Takt[]; kaempfer: Array<{ idx: number; side: number; rolle?: string }>; hind?: Hind; start: { k: Array<{ x: number; y: number }> } };
type Arena = {
  tdmHindernis: (v: unknown) => unknown;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => { gefecht: Gefecht };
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
const SPIELE: Array<[number, number]> = [[1, 1], [4, 7], [0, 22], [3, 42]];
const spiele = (A: Arena) => SPIELE.map(([f, saat]) => A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6).gefecht);

describe("TDM Hindernisse (P9): Pappwaende und Stachelfalle", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Das Protokoll beschreibt die Lage (zwei Waende mit drei Pappen, eine Falle in der Mitte)", () => {
    const g = spiele(A)[0]!;
    expect(g.hind).toBeTruthy();
    expect(g.hind!.waende).toHaveLength(2);
    expect(g.hind!.seg).toBe(3);
    expect(g.hind!.falle.x).toBe(620);
  });

  it("Eine Pappwand wird getroffen und bricht; der Zustand haengt nur an den Ereignissen (hp faellt, bricht bei 0)", () => {
    let treffer = 0, brueche = 0;
    for (const g of spiele(A)) {
      const hp = new Map<string, number>();
      for (const tk of g.takte) for (const e of tk.ereignisse) {
        if (e.typ === "wand") { treffer += 1; const k = `${e.wand}:${e.seg}`; if (hp.has(k)) { expect(hp.get(k)!).toBeGreaterThan(0); expect(e.hp!).toBeLessThan(hp.get(k)!); } hp.set(k, e.hp!); expect(e.hp!).toBeGreaterThanOrEqual(0); }   // der brechende Schlag meldet hp 0, danach kein Schlag mehr auf diese Pappe
        if (e.typ === "wand-bricht") { brueche += 1; expect(e.x).toBe(g.hind!.waende[e.wand!]!.x); }
      }
    }
    expect(treffer).toBeGreaterThan(10);
    expect(brueche).toBeGreaterThanOrEqual(1);
  });

  it("Niemand steht am Taktende in einer intakten Pappe; nach dem Bruch ist der Durchgang frei", () => {
    for (const g of spiele(A)) {
      const H = g.hind!, hp = H.waende.map(() => Array.from({ length: H.seg }, () => H.hp0));
      for (const tk of g.takte) {
        for (const e of tk.ereignisse) if (e.typ === "wand") hp[e.wand!]![e.seg!] = e.hp!;
        for (const e of tk.ereignisse) if (e.typ === "wand-bricht") hp[e.wand!]![e.seg!] = 0;
        tk.k.forEach((k) => {
          if (k.raus) return;
          H.waende.forEach((w, wi) => {
            if (Math.abs(k.x - w.x) >= H.dick || k.y < w.y - H.l / 2 || k.y > w.y + H.l / 2) return;
            const sl = H.l / H.seg, j = Math.max(0, Math.min(H.seg - 1, H.seg - 1 - Math.floor((k.y - (w.y - H.l / 2)) / sl)));
            expect(hp[wi]![j]).toBe(0);
          });
        });
      }
    }
  });

  it("Die Falle loest auf fester Uhr aus (Vorwarnung im Takt davor) und trifft Figuren beider Seiten", () => {
    const seiten = new Set<number>();
    for (const g of spiele(A)) {
      const F = g.hind!.falle;
      g.takte.forEach((tk) => {
        const warn = tk.ereignisse.some((e) => e.typ === "falle-warn"), an = tk.ereignisse.some((e) => e.typ === "falle-an");
        expect(an).toBe(tk.t >= F.phase && (tk.t - F.phase) % F.periode === 0);
        if (warn && g.takte[tk.t]) expect(g.takte[tk.t]!.ereignisse.some((e) => e.typ === "falle-an")).toBe(true);   // Warnung im Takt davor
        for (const e of tk.ereignisse) if (e.typ === "falle") { expect(an).toBe(true); seiten.add(g.kaempfer[e.ziel!]!.side); }
      });
    }
    expect(seiten.size).toBe(2);
  });

  it("Der Fallentreffer hat keinen Schuetzen (wer leer) und senkt den Stand um einen festen Anteil", () => {
    for (const g of spiele(A)) for (const tk of g.takte) for (const e of tk.ereignisse) if (e.typ === "falle") { expect(e.wer).toBeUndefined(); expect(e.wucht!).toBeGreaterThan(0); }
  });

  it("Rueckweg: tdmHindernis(\"alt\") rechnet ohne Waende und Falle (keine Hindernis-Ereignisse, kein Protokoll-Abbild)", () => {
    const vorher = A.tdmHindernis("alt");
    try {
      for (const g of spiele(A)) {
        expect(g.hind).toBeUndefined();
        for (const tk of g.takte) for (const e of tk.ereignisse) expect(/^(wand|falle)/.test(e.typ)).toBe(false);
      }
    } finally { A.tdmHindernis(vorher); }
  });

  it("Gleiche Eingabe, gleiches Gefecht (deterministisch)", () => {
    const a = spiele(A)[1]!, b = spiele(A)[1]!;
    expect(JSON.stringify(a.takte)).toBe(JSON.stringify(b.takte));
  });
});
