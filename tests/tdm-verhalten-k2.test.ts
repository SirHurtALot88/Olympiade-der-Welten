import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM K2 (19.12., docs/design/kampfsystem-leicht-15-12.md Abschnitte 7, 13 und 19): Verhalten nach Rolle im Format "Respawn", nur mit dem Stempel `kampfLeicht`.
 * Halt (Ziel gilt mindestens zwei Takte), "wer schiesst, steht", Lage-Bewertung (Luecke schliessen / jagen) und Erreichbarkeit. Hebel `tdmVerhalten("alt")` rechnet den Stand von K4.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number };
type Figur = { x: number; y: number; stand: number; raus: boolean; ziel: number | null };
type Takt = { t: number; ereignisse: Ereignis[]; k: Figur[] };
type Kaempfer = { idx: number; side: number; rolle?: string };
type Ergebnis = { gefecht: { takte: Takt[]; kaempfer: Kaempfer[] } };
type Arena = {
  tdmFormat: (v: unknown) => unknown;
  kampfLeicht: (v: unknown) => unknown;
  tdmVerhalten: (v: unknown) => unknown;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => Ergebnis;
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
const SAATEN = [1, 7];
const lauf = (A: Arena) => {
  const l: Ergebnis["gefecht"][] = [];
  for (const saat of SAATEN) for (const f of familie) l.push(A.tdmGefecht([f.heim.slice(0, 6), f.gast.slice(0, 6)], saat, 6).gefecht);
  return l;
};
const FERN = new Set(["fernkampf", "magie"]);
const d = (a: Figur, b: Figur) => Math.hypot(a.x - b.x, a.y - b.y);

/** Kehrtwenden: A -> B -> A binnen zwei Takten bei lebendem alten Ziel; Fernschuesse und wie viele davon mit hoechstens 30 % Normalschritt Bewegung. */
function kennzahlen(spiele: Ergebnis["gefecht"][]) {
  let kehr = 0, wechsel = 0, fernSchuss = 0, fernSteht = 0;
  for (const g of spiele) {
    const letzte = new Map<number, number>(), vor = new Map<number, number | undefined>();
    g.takte.forEach((tk, t) => {
      tk.k.forEach((k, i) => {
        if (k.raus) { letzte.delete(i); vor.delete(i); return; }
        const z = k.ziel, l = letzte.get(i);
        if (z != null && l != null && z !== l) { wechsel += 1; if (vor.get(i) === z) kehr += 1; }
        if (z != null) { vor.set(i, l); letzte.set(i, z); }
      });
      for (const e of tk.ereignisse) {
        if (!["treffer", "schwachstelle", "daneben"].includes(e.typ)) continue;
        if (!FERN.has(g.kaempfer[e.wer!]?.rolle ?? "")) continue;
        fernSchuss += 1;
        const vorher = t > 0 ? g.takte[t - 1]!.k[e.wer!] : undefined;
        if (vorher && d(vorher, tk.k[e.wer!]!) <= 0.3 * 240 + 1) fernSteht += 1;
      }
    });
  }
  return { kehr, wechsel, fernSchuss, fernSteht };
}

describe("TDM K2: Verhalten nach Rolle (Halt, wer schiesst steht, Lage-Bewertung)", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
    A.tdmFormat("respawn");
  }, 60_000);

  it("ohne den Stempel kampfLeicht aendert der Hebel nichts (Zeichen fuer Zeichen)", () => {
    A.kampfLeicht("aus");
    A.tdmVerhalten(null);
    const a = JSON.stringify(lauf(A).map((g) => g.takte.map((t) => t.k.map((k) => [k.x, k.y, k.ziel]))));
    A.tdmVerhalten("alt");
    const b = JSON.stringify(lauf(A).map((g) => g.takte.map((t) => t.k.map((k) => [k.x, k.y, k.ziel]))));
    A.tdmVerhalten(null);
    A.kampfLeicht(null);
    expect(a).toBe(b);
  }, 120_000);

  it("Halt: weniger Kehrtwenden (A-B-A binnen zwei Takten) als im Stand von K4", () => {
    A.kampfLeicht("an");
    A.tdmVerhalten("alt");
    const alt = kennzahlen(lauf(A));
    A.tdmVerhalten(null);
    const neu = kennzahlen(lauf(A));
    A.kampfLeicht(null);
    expect(alt.kehr).toBeGreaterThan(100);
    expect(neu.kehr).toBeLessThan(alt.kehr * 0.5);
  }, 120_000);

  it("Wer schiesst, steht: die meisten Fernschuesse fallen bei hoechstens 30 % Bewegung, deutlich mehr als vorher, und die Reichweite bleibt", () => {
    A.kampfLeicht("an");
    A.tdmVerhalten("alt");
    const alt = kennzahlen(lauf(A));
    A.tdmVerhalten(null);
    const spiele = lauf(A);
    const neu = kennzahlen(spiele);
    A.kampfLeicht(null);
    expect(neu.fernSchuss).toBeGreaterThan(200);
    expect(neu.fernSteht / neu.fernSchuss).toBeGreaterThan(0.7);
    expect(neu.fernSteht / neu.fernSchuss).toBeGreaterThan((alt.fernSteht / alt.fernSchuss) * 1.5);
    // Schuss nur bei echter Naehe (Reichweite 290 plus kleine Rundung wie bisher)
    for (const g of spiele) for (const tk of g.takte) for (const e of tk.ereignisse) {
      if (!["treffer", "schwachstelle"].includes(e.typ) || !FERN.has(g.kaempfer[e.wer!]?.rolle ?? "")) continue;
      expect(d(tk.k[e.wer!]!, tk.k[e.ziel!]!)).toBeLessThan(330);
    }
  }, 120_000);

  it("Lage-Bewertung: dieselbe Figur handelt je nach Lage verschieden (Gegner laufen an gegen niemand laeuft an)", () => {
    A.kampfLeicht("an");
    A.tdmVerhalten(null);
    const alle = new Map<string, Record<string, unknown>>();
    for (const v of familie) for (const p of [...v.heim, ...v.gast]) alle.set((p as { n: string }).n, p as Record<string, unknown>);
    const rollen = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kampfrollen.json"), "utf8")).figuren as Record<string, { rolle: string }>;
    const von = (r: string) => [...alle.values()].filter((p) => rollen[p.n as string]?.rolle === r);
    const eigene = [...von("assassine").slice(0, 5), von("heiler")[0]!];
    const nah = von("nahkampf").slice(0, 4), fm = [...von("magie"), ...von("fernkampf")];
    const anteil = (gegner: unknown[]) => {
      let jagd = 0, gesamt = 0;
      for (const saat of [1, 7, 22, 42]) {
        const g = A.tdmGefecht([eigene, gegner], saat, 6).gefecht;
        for (const tk of g.takte) tk.k.forEach((k, i) => {
          if (k.raus || g.kaempfer[i]!.side !== 0 || g.kaempfer[i]!.rolle !== "assassine" || k.ziel == null || tk.k[k.ziel]!.raus) return;
          gesamt += 1;
          const zr = g.kaempfer[k.ziel]!.rolle;
          if (zr === "fernkampf" || zr === "magie" || zr === "heiler") jagd += 1;
        });
      }
      return jagd / Math.max(1, gesamt);
    };
    const laufenAn = anteil([...nah, ...fm.slice(0, 2)]);
    const niemand = anteil([...fm.slice(0, 5), von("heiler")[1]!]);
    A.kampfLeicht(null);
    expect(niemand).toBeGreaterThan(0.9);
    expect(laufenAn).toBeLessThan(niemand - 0.2);
  }, 120_000);
});
