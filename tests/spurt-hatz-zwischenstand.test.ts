import path from "node:path";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * HATZ-ZWISCHENSTAND (23.12.): die Punkte waehrend des Rennens muessen zu dem passen, was auf der Strecke zu sehen ist.
 * Vorher streute `u.pos` in der Hatz nur nach der Kennnummer, und Gepackte standen ganz vorn (ihr `fertig` zaehlte als Zieleinlauf):
 * oben fuehrte das Team, das im Bild hinten lag und am Ende 0 : 6 verlor.
 */

type Lage = { n: string; seite: number; x: number; raus: boolean; fertig: number | null };
type Stand = { t: number; lage: Lage[]; punkte: Record<string, number>; seiten: number[] };

async function hatzStaende(zeiten: number[]): Promise<Stand[]> {
  const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
  const kontext = baueMotorKontext();
  try {
    skripte.rezepte.runInContext(kontext.fenster);
    skripte.engine.runInContext(kontext.fenster);
    for (let i = 0; i < 100 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
    const a = kontext.fenster.__arena as {
      bahnFlags: (f: object) => void;
      setDisc: (d: string) => void;
      spurtVorlauf: (ziel: number, nach: number) => number;
      spurtIsoStand: () => { rennT: number; lage: Lage[] };
      hudErlebnis: () => { seiten: number[]; spieler: { n: string; seite: number; wert: number }[] };
    };
    a.bahnFlags({ spurtFormat: "hatz" });
    a.setDisc("spurt");
    return zeiten.map((z) => {
      a.spurtVorlauf(z, 0);
      const iso = a.spurtIsoStand();
      const hud = a.hudErlebnis();
      return {
        t: iso.rennT,
        lage: iso.lage.map((l) => ({ ...l })),
        punkte: Object.fromEntries(hud.spieler.map((s) => [`${s.seite}:${s.n}`, s.wert])),
        seiten: [...hud.seiten],
      };
    });
  } finally {
    kontext.aufraeumen();
  }
}

describe("Spurt Hatz: Zwischenstand passt zur Strecke", () => {
  it("wer im Bild weiter vorn laeuft, hat mehr Punkte; Gepackte stehen hinter allen Laufenden", async () => {
    const staende = await hatzStaende([0.3, 2, 6, 11, 13, 18, 24]);
    let gepacktGesehen = false;
    for (const s of staende) {
      const p = (l: Lage) => s.punkte[`${l.seite}:${l.n}`];
      const laufend = s.lage.filter((l) => !l.raus && l.fertig == null);
      const gepackt = s.lage.filter((l) => l.raus);
      if (gepackt.length) gepacktGesehen = true;
      for (const vorn of laufend) {
        for (const hinten of laufend) {
          if (vorn.x > hinten.x + 0.01) expect(p(vorn), `t=${s.t.toFixed(1)}: ${vorn.n} vor ${hinten.n}`).toBeGreaterThan(p(hinten));
        }
        for (const g of gepackt) expect(p(vorn), `t=${s.t.toFixed(1)}: ${vorn.n} laeuft, ${g.n} ist gepackt`).toBeGreaterThan(p(g));
      }
    }
    expect(gepacktGesehen).toBe(true);
  }, 120_000);
});
