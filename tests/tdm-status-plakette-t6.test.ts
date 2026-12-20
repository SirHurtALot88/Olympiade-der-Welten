import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM T6 (20.12., Benchmark-Runde 3 Punkt T6, Messlatte 6.6 "Persoenlichkeit wirkt sichtbar"): Statuswoerter (Rueckzug, Weicht aus, Neues Ziel, Persoenlichkeitssaetze) und die Fallen-Warnungen
 * stehen auf einer kleinen dunklen Plakette. Die Plakette ist groesser als der Text; die Planung (82-05) rechnet ihren Platz mit, also liegt keine Plakette auf einer anderen. Reine Anzeige (hash-aus).
 */
type Antwort = { txt: string; k: "aktion" | "status" | "zahl"; weg: boolean; x: number; fy: number | null; hb: number; h: number };
type Eintrag = { x: number; fy: number; txt: string; crit?: boolean; status?: boolean; heil?: boolean };
type Arena = { tdmTextblasenProbe: (l: Eintrag[]) => Antwort[] };

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const POLSTER = 2;   // TDM_TB.kleinPolster in 82-05
let A: Arena;
beforeAll(async () => {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  A = kontext.fenster.__arena as Arena;
});

const plakette = (x: Antwort) => ({ x0: x.x - x.hb, x1: x.x + x.hb, y0: x.fy! - x.h * 0.85 - POLSTER, y1: x.fy! + x.h * 0.25 + POLSTER + 1 });
const schneidet = (a: ReturnType<typeof plakette>, b: ReturnType<typeof plakette>) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

describe("TDM T6 kleine Plakette fuer Statuswoerter", () => {
  it("gezeigte Status-Plaketten liegen nie uebereinander, auch im dichten Gedraenge", () => {
    const l: Eintrag[] = [];
    ["Rückzug", "Weicht aus", "Neues Ziel: Runo", "schleicht heran", "hält Abstand", "holt Hilfe"].forEach((t, i) => l.push({ x: 600 + (i % 3) * 14, fy: 420 + (i % 2) * 5, txt: t, status: true }));
    const s = A.tdmTextblasenProbe(l).filter((x) => !x.weg && x.k === "status");
    expect(s.length).toBeGreaterThan(0);
    for (let i = 0; i < s.length; i += 1) for (let j = i + 1; j < s.length; j += 1) expect(schneidet(plakette(s[i]!), plakette(s[j]!)), `${s[i]!.txt} / ${s[j]!.txt}`).toBe(false);
  });

  it("Anzeige: dunkle Plakette mit duennem Rand fuer Status und Fallen-Warnung, Aktionswoerter behalten ihre grosse Plakette", () => {
    const q = readFileSync(path.join(process.cwd(), "arena-engine/82-05-tdm-schiri.js"), "utf8");
    expect(q).toContain("kleinPolster:2");
    expect(q).toContain("KLEINE PLAKETTE (T6");
    expect(q).toContain("rgba(255,179,92,.85)");
    expect(q).toContain("if(I.stat&&!f.ansage){");
    expect(q).toContain("const aktion=I.k===\"aktion\"&&!I.stat&&!f.ansage;");
  });
});
