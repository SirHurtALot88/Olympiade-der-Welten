import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM-BENCHMARK P8b (15.12., docs/design/tdm-benchmark-bau-13-12.md, Abschnitt P8b): Heilen, Abfangen und Support im Format "Respawn".
 * Ein Heiler heilt im selben Mass, wie er Schaden machen wuerde, nie ueber das volle Leben und nur auf 2 m (88 Leinwandpunkte);
 * ein Nahkaempfer faengt hoechstens einen Treffer je Takt fuer einen Mitspieler ab, nur dicht daneben, und der Treffer trifft ihn;
 * der Hebel `tdmSupport("alt")` rechnet den Stand von P8a (keine neuen Ereignisse).
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number; von?: number; heil?: number; wucht?: number };
type Figur = { x: number; y: number; stand: number; raus: boolean };
type Takt = { t: number; ereignisse: Ereignis[]; k: Figur[] };
type Kaempfer = { idx: number; side: number; rolle?: string; stand0: number; wucht: number };
type Ergebnis = { gefecht: { takte: Takt[]; kaempfer: Kaempfer[] } };
type Arena = {
  tdmSupport: (v: unknown) => unknown;
  tdmEreignisInfo: (e: Ereignis) => { wichtigkeit: number; etiketten: string[] } | null;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => Ergebnis;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{
  heim: unknown[];
  gast: unknown[];
}>;
const REICH = 88; // 2 m in Leinwandpunkten (KZW_KOERPER.heilen.reich / schutz.reich)

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}
const spiele = (A: Arena, saat: number, f = 0) => A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6);
const abstand = (a: Figur, b: Figur) => Math.hypot(a.x - b.x, a.y - b.y);
const SAATEN = [1, 7, 22, 42, 99, 2024];

describe("TDM Support (P8b): Heilen und Abfangen im Format Respawn", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Heilen und Abfangen kommen im Gefecht vor, und zwar nur auf 2 m (Abstand am Ende des Taktes)", () => {
    let heilen = 0, abfang = 0;
    for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) {
      const g = spiele(A, saat, f).gefecht;
      for (const tk of g.takte) for (const e of tk.ereignisse) {
        if (e.typ === "heilen") { heilen += 1; expect(abstand(tk.k[e.wer!]!, tk.k[e.ziel!]!), `Saat ${saat} Takt ${tk.t} heilen`).toBeLessThanOrEqual(REICH + 12); }
        if (e.typ === "abfang") { abfang += 1; expect(abstand(tk.k[e.wer!]!, tk.k[e.ziel!]!), `Saat ${saat} Takt ${tk.t} abfang`).toBeLessThanOrEqual(REICH + 12); }
      }
    }
    expect(heilen).toBeGreaterThan(0);
    expect(abfang).toBeGreaterThan(0);
  }, 120_000);

  it("Heilen: nur reine Heiler, nie ueber das volle Leben, nie auf Gefallene, nie sich selbst; Heilung = hoechstens Wucht des Heilers", () => {
    let n = 0;
    for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) {
      const g = spiele(A, saat, f).gefecht;
      g.takte.forEach((tk, ti) => tk.ereignisse.forEach((e) => {
        if (e.typ !== "heilen") return;
        n += 1;
        const H = g.kaempfer[e.wer!]!, P = g.kaempfer[e.ziel!]!;
        expect(H.rolle).toBe("heiler");
        expect(H.side).toBe(P.side);
        expect(e.wer).not.toBe(e.ziel);
        expect(e.heil!).toBeGreaterThan(0);
        expect(e.heil!).toBeLessThanOrEqual(H.wucht * 2 + 1e-6); // wucht x Befehl (hoechstens ~3) x Trefferchance < 1: nie mehr als der Schaden, den er machen wuerde
        expect(tk.k[e.ziel!]!.stand).toBeLessThanOrEqual(P.stand0 + 1e-6);
        if (ti > 0) expect(g.takte[ti - 1]!.k[e.ziel!]!.raus, "Patient stand zu Beginn des Taktes").toBe(false);
      }));
    }
    expect(n).toBeGreaterThan(0);
  }, 120_000);

  it("Abfangen: Der Treffer traegt danach den Schuetzer als Ziel, hoechstens ein Abfangen je Schuetzer und Takt, nie sich selbst", () => {
    for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) {
      const g = spiele(A, saat, f).gefecht;
      for (const tk of g.takte) {
        const je = new Set<number>();
        tk.ereignisse.forEach((e, i) => {
          if (e.typ !== "abfang") return;
          expect(je.has(e.wer!), `Saat ${saat} Takt ${tk.t}: ${e.wer} faengt zweimal ab`).toBe(false);
          je.add(e.wer!);
          expect(e.wer).not.toBe(e.ziel);
          expect(g.kaempfer[e.wer!]!.side).toBe(g.kaempfer[e.ziel!]!.side);
          expect(g.kaempfer[e.von!]!.side).not.toBe(g.kaempfer[e.wer!]!.side);
          const folge = tk.ereignisse[i + 1]!;
          expect(["treffer", "schwachstelle"]).toContain(folge.typ);
          expect(folge.wer).toBe(e.von);
          expect(folge.ziel).toBe(e.wer);
          expect(folge.wucht).toBe(e.wucht);
        });
      }
    }
  }, 120_000);

  it("Wichtigkeit und Etiketten: heilen 3 (5 und \"rettung\", wenn der Patient unter 30 % hatte), abfang 5, beide mit \"support\"", () => {
    let rettung = 0;
    for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) for (const tk of spiele(A, saat, f).gefecht.takte) for (const e of tk.ereignisse) {
      if (e.typ !== "heilen" && e.typ !== "abfang") continue;
      const info = A.tdmEreignisInfo(e)!;
      expect(info.etiketten).toContain("support");
      if (e.typ === "abfang") expect(info.wichtigkeit).toBe(5);
      else if (info.etiketten.includes("rettung")) { rettung += 1; expect(info.wichtigkeit).toBe(5); }
      else expect(info.wichtigkeit).toBe(3);
    }
    expect(rettung).toBeGreaterThan(0);
  }, 120_000);

  it("Rueckweg: tdmSupport(\"alt\") rechnet ohne Heilen und Abfangen, \"neu\" bringt sie zurueck; dasselbe Gefecht zweimal ist bitgleich", () => {
    const vorher = A.tdmSupport("alt");
    try {
      for (const tk of spiele(A, 7).gefecht.takte) for (const e of tk.ereignisse) expect(["heilen", "abfang"]).not.toContain(e.typ);
    } finally {
      A.tdmSupport(vorher === "alt" || vorher === "neu" ? vorher : null);
    }
    const a = JSON.stringify(spiele(A, 7).gefecht.takte), b = JSON.stringify(spiele(A, 7).gefecht.takte);
    expect(a).toBe(b);
    expect(a).toMatch(/"typ":"(heilen|abfang)"/);
  }, 120_000);
});
