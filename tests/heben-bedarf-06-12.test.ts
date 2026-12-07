import path from "node:path";

import { describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

/**
 * GEWICHTHEBEN „braucht X kg" (06.12., docs/design/heben-kg-ticker-06-12.md, Backlog 29): die Bedarfszeile nennt das Stoßen, das nach
 * SINCLAIR (der Einheit der Wertung) genau zum Überholen reicht, plus die kg der Größe. Wächter: im Endstand (alles gezeigt) gilt für jede
 * gezeigte Zeile: Reißen + ziel schlägt die Zweikampf-Summe des anderen streng, ziel - 1 nur noch zum Gleichstand; der Text trägt kg der Größe
 * und die Sinclair-Zahl.
 */
type Z = { n: string; gegnerN?: string; seite?: number; duellNr: number; fuehrt?: boolean; wer?: string; ziel?: number; werGroesse?: number;
  eigenReissen?: number; gegnerReissen?: number; eigenSumme?: number; gegnerSumme?: number; text: string | null; gewonnen?: boolean };
const HEBEN_SINCLAIR = [1.552, 1.406, 1.305, 1.22, 1.145, 1.093, 1.05, 1.024, 1.008, 1.0];
const kgDerGroesse = (kg: number, g: number) => Math.round(kg / HEBEN_SINCLAIR[Math.max(1, Math.min(10, Math.round(g || 5))) - 1]);

describe("Gewichtheben: Bedarfszeile reicht nach Sinclair genau zum Überholen", () => {
  it("mehrere Saaten", async () => {
    const seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
    let gezeigt = 0;
    try {
      for (const saat of [1, 7, 42, 99, 2024, 31337]) {
        const r = (await seite.evaluate(
          (ss: number) => (window as unknown as { __arena: { hudDuellProbe: (a: string, b: number) => unknown } }).__arena.hudDuellProbe("gewichtheben", ss),
          saat,
        )) as { bedarf: (Z & { offen?: boolean })[]; offenMuster: boolean[] };
        // 07.12.: noch Stoßversuche offen (Index 3 bis 5 liegen vor aktuell 2 bzw. 4); Stoßversuch 3/3 läuft (aktuell 5) = keiner mehr offen
        expect(r.offenMuster, `Saat ${saat}`).toEqual([true, true, false]);
        // Im Endstand ist nichts mehr offen: die Zeile würde im Bühnenbild nicht mehr gezeichnet
        for (const z of r.bedarf) if (z.text != null) expect(z.offen, `Saat ${saat} ${z.n}`).toBe(false);
        for (const z of r.bedarf) {
          if (z.text == null) continue;
          gezeigt++;
          const wo = `Saat ${saat} ${z.n} gegen ${z.gegnerN}`;
          const eigen = z.eigenSumme!, gegner = z.gegnerSumme!, ziel = z.ziel!;
          if (z.fuehrt) {
            // z.n führt, der Gegner braucht im Stoßen ziel: gegnerReissen + ziel überholt z.n streng, ziel - 1 gleicht nur aus
            expect(z.gegnerReissen! + ziel, wo).toBeGreaterThan(eigen);
            expect(z.gegnerReissen! + ziel - 1, wo).toBeLessThanOrEqual(eigen);
            expect(eigen, wo).toBeGreaterThan(gegner);
          } else {
            expect(z.eigenReissen! + ziel, wo).toBeGreaterThan(gegner);
            expect(z.eigenReissen! + ziel - 1, wo).toBeLessThanOrEqual(gegner);
          }
          expect(z.text, wo).toContain(`${kgDerGroesse(ziel, z.werGroesse!)} kg (${ziel} Sinclair)`);
          expect(z.text, wo).toContain("im Stoßen");
        }
      }
    } finally {
      seite.schliessen();
    }
    expect(gezeigt).toBeGreaterThan(10);
  }, 180_000);
});
