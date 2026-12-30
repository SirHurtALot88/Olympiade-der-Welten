import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { dauerWertFaktor, dauerWertFaktorFuer } from "@/lib/resolve/dauer-nach-kadergroesse";

/**
 * TENNIS-WURFSTREUUNG (07.12., docs/design/tennis-rho-sym-07-12.md).
 *
 * Mit symmetrischer Gast-Aufstellung fiel Tennis' rho in EINEM Spiel unter die harte Schranke (0,669). Der Wurf je
 * Ballwechsel wird deshalb fuer Tennis um den Erwartungswert gestaucht (`BUEHNE_ART.tennis.wurfStreuung`, Code in
 * bauBuehne(), Modul 40-21), NUR unter der Dauer-Regel "neu2" (buehneWurfStreuung(), Muster ispyKnackSetzen()). Dieser Waechter haelt fest:
 *  - das Feld gibt es genau einmal, nur im Tennis-Rezept (sonst bewegte es eine andere Buehnen-Disziplin),
 *  - die Stauchung zieht keinen zusaetzlichen rr() und laesst die Erwartung unveraendert (Formel im Code),
 *  - die Stauchung haengt an "neu2" ("alt"/"neu" bit-gleich), der Druckmesser (Anzeige) folgt ihr (SIGMA 30 x wurfStreuung),
 *  - die PP-Abbildung hat fuer "neu2" einen eigenen Faktor ("tennis-neu2").
 */
const MODULE = path.resolve(process.cwd(), "arena-engine");
const lies = (datei: string) => readFileSync(path.join(MODULE, datei), "utf8");

describe("Tennis-Wurfstreuung", () => {
  it("steht genau einmal, im Tennis-Rezept, mit 0,5", () => {
    const treffer = readdirSync(MODULE)
      .filter((d) => d.endsWith(".js"))
      .flatMap((d) => (lies(d).match(/wurfStreuung:[0-9.]+/g) ?? []).map((m) => `${d} ${m}`));
    expect(treffer).toEqual(["40-11-tennis-art.js wurfStreuung:0.5"]);
  });

  it("staucht um den Erwartungswert, ohne zusaetzlichen rr()", () => {
    const bau = lies("40-21-buehne-bau-startreihenfolge-fechten-format.js");
    const start = bau.indexOf("if(wurfStreuung!=null){");
    expect(start).toBeGreaterThan(0);
    const block = bau.slice(start, bau.indexOf("}", start) + 1);
    expect(block).toContain(
      "const erw=erfolg*(basis+L.SPITZENMOMENT*0.35*buehneWagnisFaktor(L))+(1-erfolg)*basis*art.failAbzug;",
    );
    expect(block).toContain("punkte=erw+wurfStreuung*(punkte-erw);");
    expect(bau).toContain("const wurfStreuung=buehneWurfStreuung(art);");
    expect(block).not.toContain("rr(");
    // Die Erwartung muss genau die beiden Zweige des Wurfs darueber spiegeln.
    // LG = L, nur bei verletzten Fechtern (44-12) die gekuerzte Kopie; Tennis hat keinen solchen Plan.
    expect(bau).toContain("const LG=fvm&&ri>=fvm.k?fvm.schwach:L;");
    expect(bau).toContain("punkte=basis+LG.SPITZENMOMENT*0.35*buehneWagnisFaktor(LG);");
    expect(bau).toContain("punkte=basis*art.failAbzug;");
  });

  it("wirkt nur unter Dauer-Regel neu2", () => {
    expect(lies("40-17-buehne-inhalt-dauer-strategie.js")).toContain(
      'function buehneWurfStreuung(art){ return (art&&art.wurfStreuung!=null&&dauerRegel()==="neu2")?art.wurfStreuung:null; }',
    );
  });

  it("Druckmesser folgt der gestauchten Streuung der Regel", () => {
    const druck = lies("40-14-tennis-aufschlag-druck.js");
    expect(druck).toContain("const TENNIS_DRUCK_SIGMA_ROH=30;");
    expect(druck).toContain("TENNIS_DRUCK_SIGMA=TENNIS_DRUCK_SIGMA_ROH*(ws!=null?ws:1);");
    expect(lies("40-21-buehne-bau-startreihenfolge-fechten-format.js")).toContain("tennisDruckSigmaSetzen();");
  });

  it("PP-Abbildung: neu2 liest tennis-neu2, neu liest tennis", () => {
    const gestempelt = (regel: "alt" | "neu" | "neu2") => ({
      seasonState: { seasonId: "s1", matchdayResults: [], dauerRegel: { seasonId: "s1", regel } },
      season: { id: "s1" },
      scenarioMeta: { gameMode: "battle" },
    });
    for (const k of [2, 3, 4, 5, 6]) {
      const f2 = dauerWertFaktorFuer(gestempelt("neu2") as never, "tennis", k);
      const f1 = dauerWertFaktorFuer(gestempelt("neu") as never, "tennis", k);
      expect(f2).toEqual({ ...dauerWertFaktor("tennis-neu2", k)!, marge: 1 });
      expect(f1).toEqual({ ...dauerWertFaktor("tennis", k)!, marge: 1 });
      expect(dauerWertFaktorFuer(gestempelt("alt") as never, "tennis", k)).toBeNull();
    }
  });
});
