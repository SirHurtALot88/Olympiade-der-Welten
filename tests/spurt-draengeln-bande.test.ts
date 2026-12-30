import path from "node:path";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * SPURT-DRAENGELN, BAND UND BILD (30.12.): das grosse Band "REMPLER" nennt immer dieselben zwei Laeufer wie das Schild,
 * auf dem die Kamera haelt, auch wenn zwei Rangeleien kurz nacheinander passieren.
 */

type Stand = { rennT: number; rempelPaar: string[] | null; bande: string };

describe("Spurt-Draengeln: Band und Bild zeigen dasselbe Paar", () => {
  it("in jedem Bild mit Rangelei-Schild nennt das Band genau diese beiden", async () => {
    const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
    const kontext = baueMotorKontext();
    try {
      skripte.rezepte.runInContext(kontext.fenster);
      skripte.engine.runInContext(kontext.fenster);
      for (let i = 0; i < 100 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
      const a = kontext.fenster.__arena as {
        bahnFlags: (f: object) => void;
        spurtDraengeln: (v: string) => void;
        setDisc: (d: string) => void;
        spurtVorlauf: (ziel: number, nach: number) => number;
        spurtIsoStand: () => Stand;
      };
      a.bahnFlags({ spurtFormat: "klassisch" });
      a.spurtDraengeln("neu");
      a.setDisc("spurt");
      const paare = new Set<string>();
      for (let z = 0.1; z < 14; z += 0.1) {
        a.spurtVorlauf(z, 0);
        const s = a.spurtIsoStand();
        if (!s.rempelPaar) continue;
        const [x, y] = s.rempelPaar;
        paare.add(`${x}|${y}`);
        expect(s.bande.startsWith(`${x} `), `t=${s.rennT.toFixed(1)}: ${s.bande} / Bild ${x}, ${y}`).toBe(true);
        expect(s.bande, `t=${s.rennT.toFixed(1)}`).toContain(` ${y}`);
      }
      expect(paare.size).toBeGreaterThan(1);
    } finally {
      kontext.aufraeumen();
    }
  }, 120_000);
});
