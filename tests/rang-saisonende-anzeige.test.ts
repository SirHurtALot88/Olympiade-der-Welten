import { describe, expect, it } from "vitest";

import { mitWeltPrognose, rangTon } from "@/lib/training/rang-saisonende-anzeige";

const zeile = { disziplinId: "tennis", heute: 40, start: null, prognose: 45, delta: 5, kaderRangHeute: 2, kaderRangPrognose: 1, istZiel: true };

describe("Rang am Saisonende: Anzeige ueber der Prognose (25.12.)", () => {
  const welt = {
    seasonId: "s1",
    matchdayId: "st-1",
    ligaGroesse: 300,
    spieler: { ich: { tennis: { eignung: 43, rang: 25, rangHeute: 40 } }, mitspieler: { tennis: { eignung: 50, rang: 12, rangHeute: 12 } } },
  };

  it("nimmt Eignung, Liga-Rang und Kaderplatz aus der weitergerechneten Welt", () => {
    const [z] = mitWeltPrognose([zeile], welt, "ich");
    expect(z).toMatchObject({ prognose: 43, delta: 3, ligaRangEnde: 25, ligaRangHeute: 40, kaderRangPrognose: 2 });
  });

  it("ohne Serverantwort bleibt die Zeile wie sie ist, ohne Liga-Rang", () => {
    const [z] = mitWeltPrognose([zeile], null, "ich");
    expect(z).toMatchObject({ prognose: 45, delta: 5, ligaRangEnde: null, kaderRangPrognose: 1 });
  });

  it("faerbt rauf gruen, runter rot, gleich ohne Farbe", () => {
    expect(rangTon(150, 141)).toContain("bc-plus");
    expect(rangTon(141, 150)).toContain("bc-minus");
    expect(rangTon(141, 141)).toContain("bc-null");
  });
});
