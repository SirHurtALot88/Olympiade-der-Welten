import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM T2 (20.12., docs/design/kampfsystem-leicht-15-12.md Abschnitt 22): Rollen-Staffel im Format "Respawn", nur mit den Stempeln `kampfLeicht` UND `tdmRollen`.
 * Ohne Stempel rechnet jeder Takt Zeichen fuer Zeichen wie vorher; mit Stempel stehen weniger Figuren im Pulk, der Heiler seltener mittendrin, und es bleibt beim Kampf (Schlaege, Ausschaltungen).
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number };
type Figur = { x: number; y: number; stand: number; raus: boolean; ziel: number | null };
type Takt = { t: number; ereignisse: Ereignis[]; k: Figur[] };
type Kaempfer = { idx: number; side: number; rolle?: string };
type Gefecht = { takte: Takt[]; kaempfer: Kaempfer[] };
type Arena = {
  tdmFormat: (v: unknown) => unknown;
  kampfLeicht: (v: unknown) => unknown;
  tdmRollen: (v: unknown) => unknown;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => { gefecht: Gefecht };
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: Array<{ n: string }>; gast: Array<{ n: string }> }>;
const rollen = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kampfrollen.json"), "utf8")).figuren as Record<string, { rolle: string }>;

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

/** Kader mit allen Rollen: je Seite drei Nahkaempfer, eine Assassine, ein Fern-/Magie-Kaempfer, ein Heiler. */
function rollenKader() {
  const alle = new Map<string, { n: string }>();
  for (const v of familie) for (const p of [...v.heim, ...v.gast]) alle.set(p.n, p);
  const von = (r: string) => [...alle.values()].filter((p) => rollen[p.n]?.rolle === r);
  const nah = von("nahkampf"), ass = von("assassine"), fm = [...von("magie"), ...von("fernkampf")], hei = von("heiler");
  const seite = (o: number) => [...nah.slice(o * 3, o * 3 + 3), ass[o % ass.length]!, fm[(o * 2) % fm.length]!, hei[o % hei.length]!];
  return (n: number) => [seite(2 * n), seite(2 * n + 1)];
}
const SAATEN = [1, 7, 22, 42, 99, 2024, 5, 11];
const d = (a: Figur, b: Figur) => Math.hypot(a.x - b.x, a.y - b.y);
const ortsListe = (spiele: Gefecht[]) => JSON.stringify(spiele.map((g) => g.takte.map((t) => t.k.map((k) => [k.x, k.y, k.ziel]))));

/** Anteil der Takte mit fuenf oder mehr Figuren in 100 Punkten, Anteil Heiler-Takte mit drei oder mehr Figuren in 100 Punkten, Schlaege und Ausschaltungen je Spiel. */
function kennzahlen(spiele: Gefecht[]) {
  let takte = 0, pulk = 0, heilerTakte = 0, heilerImPulk = 0, schlaege = 0, ko = 0, weichTakte = 0, weichNah = 0, assAufWeich = 0;
  const weichRolle = (r?: string) => r === "heiler" || r === "magie" || r === "fernkampf";
  for (const g of spiele) {
    for (const tk of g.takte) {
      const L = tk.k.map((k, i) => ({ ...k, i })).filter((k) => !k.raus);
      if (!L.length) continue;
      takte += 1;
      if (Math.max(...L.map((a) => L.filter((b) => d(a, b) <= 100).length)) >= 5) pulk += 1;
      for (const h of L) {
        const rolleH = g.kaempfer[h.i]!.rolle;
        if (weichRolle(rolleH)) {
          weichTakte += 1;
          if (L.some((b) => g.kaempfer[b.i]!.side !== g.kaempfer[h.i]!.side && d(h, b) < 100)) weichNah += 1;
        }
        if (rolleH === "assassine" && h.ziel != null && weichRolle(g.kaempfer[h.ziel]?.rolle)) assAufWeich += 1;
        if (rolleH !== "heiler") continue;
        heilerTakte += 1;
        if (L.filter((b) => b.i !== h.i && d(h, b) <= 100).length >= 3) heilerImPulk += 1;
      }
      for (const e of tk.ereignisse) { if (e.typ === "treffer" || e.typ === "schwachstelle") schlaege += 1; if (e.typ === "ko") ko += 1; }
    }
  }
  return { pulk: pulk / takte, heilerImPulk: heilerImPulk / Math.max(1, heilerTakte), schlaege: schlaege / spiele.length, ko: ko / spiele.length, weichNah: weichNah / Math.max(1, weichTakte), assAufWeich: assAufWeich / spiele.length };
}

describe("TDM T2: Rollen-Staffel (nur mit kampfLeicht und Stempel tdmRollen)", () => {
  let A: Arena;
  const lauf = () => { const kader = rollenKader(); return SAATEN.map((saat, i) => A.tdmGefecht(kader(i % 3), saat + i, 6).gefecht); };
  beforeAll(async () => {
    A = await oeffne();
    A.tdmFormat("respawn");
  }, 60_000);

  it("ohne Stempel (Hebel null oder alt) aendert nichts, auch nicht mit kampfLeicht: Zeichen fuer Zeichen", () => {
    A.kampfLeicht("an");
    A.tdmRollen(null);
    const a = ortsListe(lauf());
    A.tdmRollen("alt");
    const b = ortsListe(lauf());
    A.tdmRollen(null);
    A.kampfLeicht(null);
    expect(a).toBe(b);
  }, 120_000);

  it("ohne kampfLeicht ist die Staffel wirkungslos (auch mit Hebel an)", () => {
    A.kampfLeicht("aus");
    A.tdmRollen("alt");
    const a = ortsListe(lauf());
    A.tdmRollen("an");
    const b = ortsListe(lauf());
    A.tdmRollen(null);
    A.kampfLeicht(null);
    expect(a).toBe(b);
  }, 120_000);

  it("mit Stempel: weniger Pulk (fuenf in 100 Punkten), Heiler seltener mittendrin, der Kampf bleibt (Schlaege, Ausschaltungen)", () => {
    A.kampfLeicht("an");
    A.tdmRollen("alt");
    const alt = kennzahlen(lauf());
    A.tdmRollen("an");
    const neu = kennzahlen(lauf());
    A.tdmRollen(null);
    A.kampfLeicht(null);
    expect(alt.pulk).toBeGreaterThan(0.25);
    expect(neu.pulk).toBeLessThan(alt.pulk * 0.9);
    expect(neu.heilerImPulk).toBeLessThan(alt.heilerImPulk);
    expect(neu.schlaege).toBeGreaterThan(alt.schlaege * 0.7);
    expect(neu.ko).toBeGreaterThan(alt.ko * 0.6);
  }, 180_000);

  it("T2b: Heiler und Fernkaempfer sind seltener naeher als 100 Punkte an einem Gegner; Assassinen jagen sie weiter, aber seltener", () => {
    A.kampfLeicht("an");
    A.tdmRollen("alt");
    const alt = kennzahlen(lauf());
    A.tdmRollen("an");
    const neu = kennzahlen(lauf());
    A.tdmRollen(null);
    A.kampfLeicht(null);
    expect(neu.weichNah).toBeLessThan(alt.weichNah * 0.6);
    expect(neu.assAufWeich).toBeGreaterThan(0);
    expect(neu.assAufWeich).toBeLessThan(alt.assAufWeich * 0.8);
  }, 180_000);
});
