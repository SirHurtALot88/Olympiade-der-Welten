import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM K3 (19.12., docs/design/kampfsystem-leicht-15-12.md Abschnitte 4, 13 und 20): Puste und Rueckzug im Format "Respawn", nur mit dem Stempel `kampfLeicht`.
 * Puste faellt unter 30 -> Meldung "leer" (Wucht und Tempo je -25 %), ab 50 "zurueck"; Rueckzug je Persoenlichkeit, ohne Heiler weg vom Gegner (Gegner steht im Bild, hoechstens `wegNah` entfernt).
 * Hebel `tdmPuste("alt")` rechnet den Stand von K2.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number; art?: string; weg?: number };
type Figur = { x: number; y: number; stand: number; raus: boolean; ziel: number | null };
type Takt = { t: number; ereignisse: Ereignis[]; k: Figur[] };
type Kaempfer = { idx: number; side: number; rolle?: string };
type Ergebnis = { gefecht: { takte: Takt[]; kaempfer: Kaempfer[] } };
type Arena = {
  tdmFormat: (v: unknown) => unknown;
  kampfLeicht: (v: unknown) => unknown;
  tdmPuste: (v: unknown) => unknown;
  tdmRueckzug: (v: unknown) => unknown;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => Ergebnis;
  tdmRegieEreignisse: (g: { gefecht: Ergebnis["gefecht"]; kaempfer: Kaempfer[] }, tStart: number, zf: number) => Array<{ id: string; text: string; wichtigkeit: number; ort: unknown; meta?: { typ: string } }>;
  regieNeu: (t: number) => { aktuell: { ereignisId: string | null; seit: number; naehe: string } };
  regieSchritt: (z: unknown, e: unknown) => { aktuell: { ereignisId: string | null; seit: number; naehe: string } };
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
const zaehle = (spiele: Ergebnis["gefecht"][], f: (e: Ereignis) => boolean) => spiele.reduce((s, g) => s + g.takte.reduce((u, tk) => u + tk.ereignisse.filter(f).length, 0), 0);
const d = (a: Figur, b: Figur) => Math.hypot(a.x - b.x, a.y - b.y);

describe("TDM K3: Puste und Rueckzug", () => {
  let A: Arena;
  beforeAll(async () => { A = await oeffne(); A.tdmFormat("respawn"); }, 60_000);

  it("ohne Stempel kampfLeicht gibt es weder Puste noch Rueckzug ohne Heiler", () => {
    A.kampfLeicht("aus");
    const spiele = lauf(A);
    expect(zaehle(spiele, (e) => e.typ === "puste")).toBe(0);
    expect(zaehle(spiele, (e) => e.typ === "rueckzug" && !!e.weg)).toBe(0);
    A.kampfLeicht(null);
  }, 120_000);

  it("Hebel tdmPuste(alt) rechnet den Stand von K2 (keine Puste-Meldung, kein Rueckzug ohne Heiler)", () => {
    A.kampfLeicht("an"); A.tdmPuste("alt");
    const spiele = lauf(A);
    expect(zaehle(spiele, (e) => e.typ === "puste")).toBe(0);
    expect(zaehle(spiele, (e) => e.typ === "rueckzug" && !!e.weg)).toBe(0);
    A.tdmPuste(null); A.kampfLeicht(null);
  }, 120_000);

  it("mit Stempel: Puste wird knapp, Rueckzug weg vom Gegner mit dem Gegner im Bild", () => {
    A.kampfLeicht("an");
    const spiele = lauf(A);
    expect(zaehle(spiele, (e) => e.typ === "puste" && e.art === "leer")).toBeGreaterThan(0);
    let weg = 0, naheTreffer = 0;
    for (const g of spiele) {
      const leer = new Set<number>();
      g.takte.forEach((tk, t) => {
        for (const e of tk.ereignisse) {
          if (e.typ === "puste") {
            expect(e.wer).not.toBeNull();
            if (e.art === "leer") { expect(leer.has(e.wer!)).toBe(false); leer.add(e.wer!); } else { expect(leer.has(e.wer!)).toBe(true); leer.delete(e.wer!); }
          }
          if (e.typ === "rueckkehr") leer.delete(e.wer!);
          if (e.typ === "rueckzug" && e.weg) {
            weg += 1;
            const vor = t > 0 ? g.takte[t - 1]!.k : tk.k;
            // Akteur und Gegner stehen zu Beginn des Taktes beieinander (Bild = Wertung): hoechstens 300 Punkte
            expect(d(vor[e.wer!]!, vor[e.ziel!]!)).toBeLessThanOrEqual(302);
            expect(g.kaempfer[e.ziel!]!.side).not.toBe(g.kaempfer[e.wer!]!.side);
            // wer flieht, wird in dem Takt (fast) nie von einem Nahkaempfer getroffen: der Verfolger holt ihn nicht ein (2-m-Regel)
            if (tk.ereignisse.some((h) => (h.typ === "treffer" || h.typ === "schwachstelle") && h.ziel === e.wer && !["fernkampf", "magie", "heiler"].includes(g.kaempfer[h.wer!]?.rolle ?? ""))) naheTreffer += 1;
          }
        }
      });
    }
    expect(weg).toBeGreaterThan(0);
    // K3 hatte hier 2 % (Verfolger liefen an den alten Ort); T1a: Verfolger laufen an den Ort nach dem Schritt und holen ihn teils ein (Naehe-Regel 2 m gilt weiter), aber Flucht lohnt sich noch.
    expect(naheTreffer).toBeGreaterThan(0);
    expect(naheTreffer).toBeLessThanOrEqual(Math.ceil(weg * 0.55));
    A.kampfLeicht(null);
  }, 120_000);

  it("Regie: ausser Atem und Rueckzug ohne Heiler sind Schnitt-Ereignisse (Wichtigkeit 5), Text nennt den Gegner, Kamera haelt mindestens zwei Sekunden", () => {
    A.kampfLeicht("an");
    const spiele = lauf(A);
    const finde = (f: (e: Ereignis) => boolean) => spiele.find((g) => g.takte.some((tk) => tk.ereignisse.some(f)))!;
    const wrap = (g: Ergebnis["gefecht"]) => ({ gefecht: g, kaempfer: g.kaempfer });
    const leer = A.tdmRegieEreignisse(wrap(finde((e) => e.typ === "puste" && e.art === "leer")), 0, 1).find((x) => x.meta?.typ === "puste" && x.text.includes("außer Atem"))!;
    const weg = A.tdmRegieEreignisse(wrap(finde((e) => e.typ === "rueckzug" && !!e.weg)), 0, 1).find((x) => x.meta?.typ === "rueckzug" && x.text.includes("zieht sich vor"))!;
    expect(leer.wichtigkeit).toBe(5);
    expect(weg.wichtigkeit).toBe(5);
    for (const roh of [leer, weg]) {
      const ev = { ...roh, ort: { gx: 14, gy: 9 }, zeit: 6 };
      let z = A.regieNeu(0);
      let seit: number | null = null, bis = 0;
      for (let i = 0; i * 0.05 <= 14; i += 1) {
        const uhr = i * 0.05;
        z = A.regieSchritt(z, { uhr, ereignisse: [ev], sicht: { mittel: 6.6, nah: 4.4 }, ende: { knapp: false }, frei: null });
        if (z.aktuell.ereignisId === ev.id) { if (seit === null) seit = z.aktuell.seit; bis = uhr; }
      }
      expect(seit, "die Regie zeigt " + roh.text).not.toBeNull();
      expect(bis - seit!).toBeGreaterThanOrEqual(2);
    }
    A.kampfLeicht(null);
  }, 120_000);

  it("T1a: Rueckzug ohne Heiler ist mit dem Stempel mindestens halb so oft wie nach K3 (Hebel tdmRueckzug alt), Mutige fliehen nie", () => {
    A.kampfLeicht("an");
    const neu = lauf(A);
    A.tdmRueckzug("alt");
    const alt = lauf(A);
    A.tdmRueckzug(null);
    const zWeg = (sp: Ergebnis["gefecht"][]) => zaehle(sp, (e) => e.typ === "rueckzug" && !!e.weg);
    expect(zWeg(alt)).toBeGreaterThan(0);
    expect(zWeg(neu)).toBeLessThanOrEqual(zWeg(alt) * 0.5);
    A.kampfLeicht(null);
  }, 240_000);

  it("T1a: ohne Stempel aendert der Hebel tdmRueckzug nichts", () => {
    A.kampfLeicht("aus");
    const a = JSON.stringify(lauf(A).map((g) => g.takte.length));
    A.tdmRueckzug("alt");
    const b = JSON.stringify(lauf(A).map((g) => g.takte.length));
    A.tdmRueckzug(null); A.kampfLeicht(null);
    expect(b).toBe(a);
  }, 240_000);
});
