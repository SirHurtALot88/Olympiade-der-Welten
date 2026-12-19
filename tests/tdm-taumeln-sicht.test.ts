import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM K4 TAUMELN SICHTBAR (19.12.): "Bild = Wertung" fuer das Taumeln. Nur Anzeige und Kamera, die Wertung bleibt (Stempel kampfLeicht, Standard aus).
 *  - NAEHE-WAECHTER: Ein Nahkampf-Taumeln hat Angreifer und Ziel in der Rechnung nebeneinander (Nahkampf-Schlagabstand 66 bis 72, Grenze 100 Punkte; Chris, 13.12.: Kontakt nur bei echter Naehe).
 *    Ein Fernkaempfer (Kanone) darf taumeln lassen, aber nur mit einem Treffer desselben Schuetzen im selben Takt: gezeigt wird dann sein Geschoss, kein Stoss-Strich ueber das Feld.
 *  - KAMERA: Die Regie schneidet auf das Taumeln (Wichtigkeit 5, mindestens "mittel") und haelt die Einstellung mindestens zwei Sekunden.
 *  - ZEITPUNKT: Das Taumeln kommt nach dem Schlag, der es ausloest.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number };
type Figur = { x: number; y: number };
type Takt = { t: number; ereignisse: Ereignis[]; k: Figur[] };
type Gefecht = { gefecht: { takte: Takt[]; kaempfer: Array<{ idx: number; n: string }> } };
type RegieEv = { id: string; zeit: number; wichtigkeit: number; text: string; etiketten: string[]; meta?: { typ: string } };
type Arena = {
  kampfLeicht: (v: unknown) => unknown;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => Gefecht;
  tdmRegieEreignisse: (g: unknown, tStart: number, zf: number, teams?: string[]) => RegieEv[];
  regieNeu: (uhr: number) => { aktuell: { naehe: string; seit: number; ereignisId: string | null } };
  regieSchritt: (z: unknown, e: unknown) => { aktuell: { naehe: string; seit: number; ereignisId: string | null } };
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;
const rollen = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kampfrollen.json"), "utf8")).figuren as Record<string, { rolle: string; waffe: string }>;
const SAATEN = [1, 7, 22, 42, 99, 123, 5, 6];
const NAHKAMPF_MAX = 100;   // Punkte
const FERN = new Set(["fernkampf", "magie", "heiler"]);

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

describe("TDM Taumeln sichtbar (K4, Anzeige)", () => {
  let A: Arena;
  const gefechte: Gefecht[] = [];
  beforeAll(async () => {
    A = await oeffne();
    A.kampfLeicht("an");
    for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) gefechte.push(A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6));
  }, 120_000);

  it("Naehe-Waechter: Nahkampf-Taumeln nur bei echter Naehe, Fern-Taumeln nur mit eigenem Treffer im selben Takt", () => {
    let nah = 0, fern = 0;
    for (const g of gefechte) {
      for (const tk of g.gefecht.takte) for (const e of tk.ereignisse) {
        if (e.typ !== "taumeln") continue;
        const a = tk.k[e.wer!]!, z = tk.k[e.ziel!]!, name = g.gefecht.kaempfer[e.wer!]!.n, rolle = rollen[name]?.rolle ?? "?";
        if (FERN.has(rolle)) {
          fern += 1;
          expect(tk.ereignisse.some((x) => (x.typ === "treffer" || x.typ === "schwachstelle") && x.wer === e.wer && x.ziel === e.ziel), `Fern-Taumeln ${name} ohne Treffer`).toBe(true);
        } else {
          nah += 1;
          expect(Math.hypot(a.x - z.x, a.y - z.y), `Nahkampf-Taumeln ${name} auf ${e.ziel}: Abstand`).toBeLessThanOrEqual(NAHKAMPF_MAX);
        }
      }
    }
    expect(nah, "ohne Nahkampf-Taumeln prueft der Waechter nichts").toBeGreaterThan(5);
    expect(fern + nah).toBeGreaterThan(10);
  });

  it("Regie: Taumeln hat Wichtigkeit 5, einen eigenen Satz und kommt nach dem Treffer, der es ausloest", () => {
    let n = 0;
    for (const g of gefechte.slice(0, 40)) {
      const ev = A.tdmRegieEreignisse(g, 0, 1);
      for (const x of ev) {
        if (x.meta?.typ !== "taumeln") continue;
        n += 1;
        expect(x.wichtigkeit).toBe(5);
        expect(x.text).toContain("taumelt unter dem Schlag von");
        const [takt] = x.id.split(":");
        const treffer = ev.filter((y) => y.id.startsWith(takt + ":") && (y.meta?.typ === "treffer" || y.meta?.typ === "schwachstelle") && y.zeit <= x.zeit);
        expect(treffer.length, `Takt ${takt}: ein Treffer davor`).toBeGreaterThan(0);
      }
    }
    expect(n).toBeGreaterThan(0);
  });

  it("Kamera: die Regie schneidet auf das Taumeln und haelt mindestens zwei Sekunden", () => {
    const g = gefechte.find((x) => x.gefecht.takte.some((tk) => tk.ereignisse.some((e) => e.typ === "taumeln")))!;
    const taumeln = A.tdmRegieEreignisse(g, 0, 1).find((x) => x.meta?.typ === "taumeln")!;
    const ev = { ...taumeln, ort: { gx: 14, gy: 9 }, zeit: 6 };
    let z = A.regieNeu(0);
    let seit: number | null = null, bis = 0;
    for (let i = 0; i * 0.05 <= 14; i += 1) {
      const uhr = i * 0.05;
      z = A.regieSchritt(z, { uhr, ereignisse: [ev], sicht: { mittel: 6.6, nah: 4.4 }, ende: { knapp: false }, frei: null });
      if (z.aktuell.ereignisId === ev.id) { if (seit === null) seit = z.aktuell.seit; bis = uhr; expect(["mittel", "nah"]).toContain(z.aktuell.naehe); }
    }
    expect(seit, "die Regie zeigt das Taumeln").not.toBeNull();
    expect(bis - seit!, "Haltedauer in Sekunden").toBeGreaterThanOrEqual(2);
  });

  it("Anzeige: Wanken, Sterne und Ruestungs-Schild stehen im Quelltext, der Stoss-Strich nur bei Naehe", () => {
    const q = readFileSync(path.join(process.cwd(), "arena-engine/82-02-tdm-best-of-3-verdrahtung.js"), "utf8");
    expect(q).toContain('typ:"taumel"');
    expect(q).toContain("if(nah)tdmKoerperFxLegen({typ:\"rempler\"");
    expect(q).toContain("TDM_TAUMEL_BIS.get(u)");
    expect(q).toContain("Rueck-Ruck");
    expect(q).toContain("TDM_RUESTUNG_NAME");
  });
});
