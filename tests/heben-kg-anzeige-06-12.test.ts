import path from "node:path";

import { describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

/**
 * GEWICHTHEBEN KG-ANZEIGE (06.12., docs/design/heben-kg-anzeige-06-12.md): die Buehne zeigte unter dem Heber die gehobenen kg
 * der Groesse (242), die Duell-Kachel des HUD die gebuchte Sinclair-Summe (277). Jetzt traegt die Buehnenzeile beide Zahlen
 * („242 kg · 277 Sinclair"); Waechter: ihr Sinclair-Wert ist am Ende genau die Zahl der Duell-Kachel und die gebuchte Summe.
 */
type Zeile = { n: string; seite: number; duellNr: number; text: string; sinclair: number; summe: number };
type Sonde = { leiste: Array<{ brett: number; a: string[]; b: string[]; stand: [number, number] | null; einheit?: string }>; buehnenZeile: Zeile[] };

describe("Gewichtheben: Buehnenzeile und Duell-Kachel nennen dieselbe Zahl", () => {
  it("Sinclair der Buehnenzeile = Kachel = gebuchte Summe (mehrere Saaten)", async () => {
    const seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
    try {
      for (const saat of [1, 7, 42, 99, 2024]) {
        const r = (await seite.evaluate(
          (ss: number) => (window as unknown as { __arena: { hudDuellProbe: (a: string, b: number) => unknown } }).__arena.hudDuellProbe("gewichtheben", ss),
          saat,
        )) as Sonde;
        expect(r.leiste.length).toBeGreaterThan(0);
        for (const k of r.leiste) {
          expect(k.einheit).toBe("Sinclair");
          const za = r.buehnenZeile.find((z) => z.seite === 0 && z.duellNr === k.brett)!;
          const zb = r.buehnenZeile.find((z) => z.seite === 1 && z.duellNr === k.brett)!;
          expect([za.sinclair, zb.sinclair], `Saat ${saat} Duell ${k.brett + 1}: Zeile gegen Kachel`).toEqual(k.stand);
          expect([za.sinclair, zb.sinclair], `Saat ${saat} Duell ${k.brett + 1}: Zeile gegen Buchung`).toEqual([za.summe, zb.summe]);
          for (const z of [za, zb]) {
            if (z.sinclair > 0) expect(z.text, `Saat ${saat} ${z.n}`).toMatch(new RegExp(`kg · ${z.sinclair} Sinclair$`));
            else expect(z.text).toBe("Zweikampf —");
          }
        }
      }
    } finally {
      seite.schliessen();
    }
  }, 120_000);
});
