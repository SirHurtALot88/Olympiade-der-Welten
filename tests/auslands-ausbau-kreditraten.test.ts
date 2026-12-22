import { describe, expect, it } from "vitest";

import { ausbauJahr } from "@/lib/schatten/auslands-ausbau";
import { schattenJahresRaten } from "@/lib/schatten/schatten-kredit";

/** Ein Klub mit 12 Spielern zu je 9 C Gehalt; `rest` = Restschuld eines Kredits, der dieses Jahr ganz faellig ist. */
const klub = (kasse: number, rest = 0) =>
  ({
    id: "AUR-1-01",
    k: "AUR",
    liga: 1,
    kasse,
    spieler: Array.from({ length: 12 }, (_, i) => ({ p: `p${i}`, g: 9, e: 9 })),
    ...(rest > 0 ? { kredite: [{ rest, zins: 0.1, rate: rest * 1.1, raten: 1 }] } : {}),
  }) as never as Parameters<typeof ausbauJahr>[0];

describe("Ausbau im Ausland: Kreditraten der Saison werden nicht verbaut", () => {
  it("mit Kredit bleibt mehr in der Kasse, und zwar genug fuer die Raten", () => {
    const ohne = ausbauJahr(klub(375), 3, "neu");
    const mit = ausbauJahr(klub(375, 200), 3, "neu");
    expect(mit.ausbau ?? 0).toBeLessThan(ohne.ausbau ?? 0);
    expect(mit.kasse).toBeGreaterThanOrEqual(schattenJahresRaten(mit));
  });

  it("frisst die Rate den Ueberschuss ganz, wird nicht gebaut", () => {
    const klamm = ausbauJahr(klub(375, 360), 3, "neu");
    expect(klamm.ausbau).toBe(0);
    expect(klamm.kasse).toBe(375);
  });
});
