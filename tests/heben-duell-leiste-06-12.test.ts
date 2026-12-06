import path from "node:path";

import { describe, expect, it } from "vitest";

// @ts-expect-error reines JS-Modul ohne Typen
import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

/**
 * GEWICHTHEBEN-DUELL-LEISTE (06.12., docs/design/heben-duell-leiste-06-12.md): die Duell-Leiste des Arena-HUD zeigte eine
 * eigene Paarung (Platz 1 gegen Platz 1 nach Impact) und zaehlte deshalb andere gewonnene Duelle als Banner und Buchung
 * (4 : 1 gegen 3 : 2). Jetzt liest sie Paarung und Urteil aus dem Motor (`duellNr`, `hebenDuellEntschieden`).
 * Waechter: Leiste = Banner = gebuchter Seitenstand, und jede Leistenzeile ist genau das Paar des Motors.
 */
type Leiste = { brett: number; a: string[]; b: string[]; status: string; punkte: number | null };
type Sonde = { gebucht: [number, number]; banner: [number, number]; leiste: Leiste[]; paare: Array<[string, string, number, boolean]> | null };

describe("Duell-Leiste des HUD folgt dem Motor", () => {
  it("zaehlt dieselben gewonnenen Duelle wie Banner und Buchung (Heben, Fechten, Tennis, Speed-Schach, mehrere Saaten)", async () => {
    const seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
    try {
      for (const d of ["gewichtheben", "fechten", "tennis", "speed-schach"]) {
        for (const saat of [1, 7, 42, 99, 2024]) {
          const r = (await seite.evaluate(
            ([dd, ss]: [string, number]) => (window as unknown as { __arena: { hudDuellProbe: (a: string, b: number) => unknown } }).__arena.hudDuellProbe(dd, ss),
            [d, saat],
          )) as Sonde;
          const z: [number, number] = [0, 0];
          for (const x of r.leiste) if (x.status === "fertig" && x.punkte != null) { z[0] += x.punkte; z[1] += 1 - x.punkte; }
          expect(z, `${d} Saat ${saat}: Leiste gegen Banner`).toEqual(r.banner);
          expect(z, `${d} Saat ${saat}: Leiste gegen Buchung`).toEqual(r.gebucht);
          if (d === "gewichtheben") {
            expect(r.leiste.length).toBeGreaterThan(0);
            for (const x of r.leiste) {
              const p = r.paare!.find((q) => q[2] === x.brett)!;
              expect([x.a[0], x.b[0]], `Heben Saat ${saat}: Paarung Duell ${x.brett + 1}`).toEqual([p[0], p[1]]);
              expect(x.punkte, `Heben Saat ${saat}: Urteil Duell ${x.brett + 1}`).toBe(p[3] ? 1 : 0);
            }
          }
        }
      }
    } finally {
      seite.schliessen();
    }
  }, 120_000);
});
