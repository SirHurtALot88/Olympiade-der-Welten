import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM T5 (20.12., Sichtung Runde 3): KAMERA HAELT auf Ausschaltung und Schwachstellen-Treffer. Reine Anzeige (Regie, 61-10 Regel 11 und 12, 82-04).
 *  - HALT: nach dem Ereignis bleibt die Einstellung mindestens 1,5 s stehen (auch gegen einen anderen Schnitt), danach geht es zurueck zur Totale, ohne die 3 s Ruhe abzuwarten.
 *  - NAHAUFNAHME: auch der Schwachstellen-Treffer (Wichtigkeit 4) bekommt die Nahaufnahme, soweit Akteur und Ziel beide ins Bild passen; sonst Mittel, sonst Totale.
 *  - AKTEUR UND ZIEL ZUSAMMEN IM BILD: in echten Gefechten liegen beide innerhalb der Sichtweite der gewaehlten Naehe.
 */
type Ort = { gx: number; gy: number; spanne?: number; figuren?: number[] | null };
type Ereignis = { id: string; zeit: number; ort: Ort; wichtigkeit: number; etiketten: string[]; text: string; grund: string; ortName: string; haltSek?: number; naheMin?: string; meta?: { typ: string } };
type Einstellung = { naehe: string; seit: number; ereignisId: string | null; art: string; ziel: Ort | null };
type Zustand = { aktuell: Einstellung; geplant: { cutZeit: number } | null };
type Eingabe = { uhr: number; ereignisse: Ereignis[]; sicht: { mittel: number; nah: number }; ende: { knapp: boolean; voraus?: boolean }; frei: null };
type Arena = {
  regieNeu: (uhr: number) => Zustand;
  regieSchritt: (z: Zustand, e: Eingabe) => Zustand;
  tdmRegieEreignisse: (g: unknown, tStart: number, zf: number, teams?: string[]) => Ereignis[];
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => { gefechte?: unknown[] } & Record<string, unknown>;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;
const SICHT = { mittel: 6.6, nah: 4.4 };
const FAHRT_ANTEIL = 0.8;
const BILD = 1 / 60;
const SAATEN = [1, 7, 42, 99, 22, 2024, 3, 8];

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  vm.runInContext("window.__olyArenaKader = { heim: [], gast: [], aufstellung: {}, mutatoren: [] };", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

const ev = (id: string, zeit: number, wichtigkeit: number, ort: Partial<Ort> = {}, extra: Partial<Ereignis> = {}): Ereignis => ({
  id, zeit, ort: { gx: 10, gy: 9, ...ort }, wichtigkeit, etiketten: [], text: `Ereignis ${id}`, grund: `Ereignis ${id} passiert`, ortName: "Mitte", ...extra,
});
const ko = (id: string, zeit: number, ort: Partial<Ort> = {}) => ev(id, zeit, 8, { spanne: 1.5, ...ort }, { haltSek: 1.5, naheMin: "nah" });
type Spur = { uhr: number; z: Zustand };
function laufen(A: Arena, ereignisse: Ereignis[], bis: number): Spur[] {
  let z = A.regieNeu(0);
  const spur: Spur[] = [];
  for (let i = 0; i * BILD <= bis; i += 1) {
    const uhr = i * BILD;
    z = A.regieSchritt(z, { uhr, ereignisse: ereignisse.filter((x) => x.zeit >= uhr - 4 && x.zeit <= uhr + 6), sicht: SICHT, ende: { knapp: false, voraus: false }, frei: null });
    spur.push({ uhr, z });
  }
  return spur;
}
const einstellungen = (spur: Spur[]) => {
  const aus: Einstellung[] = [];
  for (const s of spur) if (!aus.length || aus[aus.length - 1]!.seit !== s.z.aktuell.seit) aus.push(s.z.aktuell);
  return aus;
};

describe("TDM T5: Kamera haelt auf Ausschaltung und Schwachstelle", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Halt: nach der Ausschaltung bleibt die Nahaufnahme 1,5 s stehen, auch wenn ein anderes Ereignis folgt", () => {
    const spur = laufen(A, [ko("ko", 10), ev("spaeter", 11.0, 6, { gx: 25, gy: 4 })], 16);
    const imBild = spur.filter((s) => s.uhr >= 9.5 && s.uhr <= 11.5);
    for (const s of imBild) {
      expect(s.z.aktuell.ereignisId, `Uhr ${s.uhr.toFixed(2)}`).toBe("ko");
      expect(s.z.aktuell.naehe).toBe("nah");
    }
    // danach darf geschnitten werden
    expect(spur.some((s) => s.uhr > 11.5 && s.z.aktuell.ereignisId !== "ko")).toBe(true);
  });

  it("danach zurueck: ohne weiteres Ereignis kehrt die Kamera nach dem Halt zur Totale zurueck (nicht erst 3 s nach dem Ereignis)", () => {
    const spur = laufen(A, [ko("ko", 10)], 16);
    const alle = einstellungen(spur);
    const nah = alle.find((e) => e.ereignisId === "ko")!;
    const weit = alle.find((e) => e.seit > nah.seit && e.naehe === "weit")!;
    expect(nah.naehe).toBe("nah");
    // frueheste Rueckkehr: nach dem Halt (Ereignis + 1,5 s) und 3 s nach dem harten Schnitt (Regel 4); vorher erst 3 s nach dem Ereignis (13,0 s)
    expect(weit.seit).toBeGreaterThanOrEqual(11.5 - 1e-6);
    expect(weit.seit).toBeLessThanOrEqual(Math.max(11.5, nah.seit + 3) + 0.1);
    expect(weit.seit).toBeLessThan(12.9);
  });

  it("Schwachstelle (Wichtigkeit 4) bekommt Nahaufnahme, wenn beide ins Bild passen; sonst Mittel, sonst Totale", () => {
    const schw = (spanne: number) => ev("sw", 10, 4, { spanne }, { haltSek: 1.5, naheMin: "nah" });
    const naheBei = (spanne: number) => einstellungen(laufen(A, [schw(spanne)], 14)).find((e) => e.ereignisId === "sw")?.naehe ?? "weit";
    expect(naheBei(1.5)).toBe("nah");
    expect(naheBei(2 * SICHT.nah * FAHRT_ANTEIL + 1)).toBe("mittel");
    expect(naheBei(2 * SICHT.mittel * FAHRT_ANTEIL + 1)).toBe("weit");
    // ohne Halt-Angaben (ein gewoehnlicher Treffer-Strom der anderen Disziplinen) bleibt es bei der Wichtigkeit
    const gewoehnlich = einstellungen(laufen(A, [ev("sw2", 10, 4)], 14)).find((e) => e.ereignisId === "sw2");
    expect(gewoehnlich?.naehe).toBe("mittel");
  });

  it("echte Gefechte: Ausschaltung und Schwachstelle tragen Halt, die gezeigte Naehe haelt beide im Bild, der Halt dauert mindestens 1,5 s", () => {
    let gezeigt = 0, gesamt = 0, schwGezeigt = 0, koGezeigt = 0;
    for (const saat of SAATEN) {
      const r = A.tdmGefecht([familie[0]!.heim.slice(0, 6), familie[0]!.gast.slice(0, 6)], saat, 6);
      for (const g of (r.gefechte && r.gefechte.length ? r.gefechte : [r])) {
        const evs = A.tdmRegieEreignisse(g, 0, 1);
        for (const e of evs) {
          const hat = e.meta?.typ === "ko" || e.meta?.typ === "schwachstelle";
          expect(e.haltSek ?? 0, `${e.meta?.typ}`).toBe(hat ? 1.5 : 0);
          expect(e.naheMin ?? null).toBe(hat ? "nah" : null);
        }
        const spur = laufen(A, evs, evs[evs.length - 1]!.zeit + 6);
        const alle = einstellungen(spur);
        for (const e of evs.filter((x) => x.haltSek)) {
          gesamt += 1;
          const e1 = alle.find((x) => x.ereignisId === e.id);
          if (!e1) continue;
          gezeigt += 1;
          if (e.meta?.typ === "ko") koGezeigt += 1; else schwGezeigt += 1;
          // beide im Bild: die Naehe passt zur Spanne (mittel/nah), sonst Totale
          if (e1.naehe !== "weit" && e.ort.spanne != null) expect(e.ort.spanne / 2, `Saat ${saat} ${e.id}`).toBeLessThanOrEqual(SICHT[e1.naehe as "nah" | "mittel"] * FAHRT_ANTEIL + 1e-9);
          // Halt: bis Ereignis + 1,5 s zeigt die Regie noch dieselbe Einstellung
          for (const s of spur) if (s.uhr >= e1.seit && s.uhr <= e.zeit + 1.5 - 0.05) expect(s.z.aktuell.seit, `Saat ${saat} ${e.id} Uhr ${s.uhr.toFixed(2)}`).toBe(e1.seit);
        }
      }
    }
    expect(gesamt).toBeGreaterThan(20);
    expect(koGezeigt).toBeGreaterThan(5);
    expect(gezeigt).toBeGreaterThan(gesamt * 0.1);
    expect(schwGezeigt).toBeGreaterThan(0);
  }, 120_000);
});
