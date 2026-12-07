import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * TENNIS-WURFSTREUUNG (07.12., docs/design/tennis-rho-sym-07-12.md).
 *
 * Mit symmetrischer Gast-Aufstellung fiel Tennis' rho in EINEM Spiel unter die harte Schranke (0,669). Der Wurf je
 * Ballwechsel wird deshalb fuer Tennis um den Erwartungswert gestaucht (`BUEHNE_ART.tennis.wurfStreuung`, Code in
 * bauBuehne(), Modul 40-21). Dieser Waechter haelt fest:
 *  - das Feld gibt es genau einmal, nur im Tennis-Rezept (sonst bewegte es eine andere Buehnen-Disziplin),
 *  - die Stauchung zieht keinen zusaetzlichen rr() und laesst die Erwartung unveraendert (Formel im Code),
 *  - der Druckmesser (Anzeige) ist auf die gestauchte Streuung nachgezogen (SIGMA 10 statt 30).
 */
const MODULE = path.resolve(process.cwd(), "arena-engine");
const lies = (datei: string) => readFileSync(path.join(MODULE, datei), "utf8");

describe("Tennis-Wurfstreuung", () => {
  it("steht genau einmal, im Tennis-Rezept, mit 0,35", () => {
    const treffer = readdirSync(MODULE)
      .filter((d) => d.endsWith(".js"))
      .flatMap((d) => (lies(d).match(/wurfStreuung:[0-9.]+/g) ?? []).map((m) => `${d} ${m}`));
    expect(treffer).toEqual(["40-11-tennis-art.js wurfStreuung:0.35"]);
  });

  it("staucht um den Erwartungswert, ohne zusaetzlichen rr()", () => {
    const bau = lies("40-21-buehne-bau-startreihenfolge-fechten-format.js");
    const start = bau.indexOf("if(art.wurfStreuung!=null){");
    expect(start).toBeGreaterThan(0);
    const block = bau.slice(start, bau.indexOf("}", start) + 1);
    expect(block).toContain(
      "const erw=erfolg*(basis+L.SPITZENMOMENT*0.35*buehneWagnisFaktor(L))+(1-erfolg)*basis*art.failAbzug;",
    );
    expect(block).toContain("punkte=erw+art.wurfStreuung*(punkte-erw);");
    expect(block).not.toContain("rr(");
    // Die Erwartung muss genau die beiden Zweige des Wurfs darueber spiegeln.
    expect(bau).toContain("punkte=basis+L.SPITZENMOMENT*0.35*buehneWagnisFaktor(L);");
    expect(bau).toContain("punkte=basis*art.failAbzug;");
  });

  it("Druckmesser folgt der gestauchten Streuung", () => {
    expect(lies("40-14-tennis-aufschlag-druck.js")).toContain("const TENNIS_DRUCK_SIGMA=10;");
  });
});
