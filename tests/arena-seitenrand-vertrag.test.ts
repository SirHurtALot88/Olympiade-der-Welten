/**
 * Quelltext-Vertrag zum Seitenrand der Buehnen-Anzeige (05.12., docs/design/arena-seitenleisten-05-12.md).
 *
 * Im Arena-HUD liegen die Spielerkarten der App (`.kol.l` / `.kol.r`) halbtransparent ueber der Engine-Leinwand. Der Host misst
 * sie und meldet Breite und Unterkante ueber `__arena.seitenRand(l, r, ul, ur)` (logische Leinwand-Pixel); die Buehnen-Zeichner
 * halten ihre Seitenbloecke mit `SEITEN_RAND_L/R` bzw. `SEITEN_UNTEN_L/R` frei. Reine Anzeige: nie in der Wertung, nie in rr().
 * Wird rot, wenn ein Zeichner die Variablen nicht mehr liest oder der Host die Sonde nicht mehr ruft.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const WURZEL = path.resolve(__dirname, "..");
const lies = (rel: string) => readFileSync(path.join(WURZEL, rel), "utf8");

describe("Arena-Seitenrand: Host meldet, Buehnen-Zeichner halten frei", () => {
  it("die Sonde setzt vier modulweite Variablen und die Engine deklariert sie", () => {
    const chassis = lies("arena-engine/40-buehne-chassis.js");
    expect(chassis).toMatch(/let SEITEN_RAND_L=0, SEITEN_RAND_R=0, SEITEN_UNTEN_L=0, SEITEN_UNTEN_R=0;/);
    const sonden = lies("arena-engine/90-sonden-protokoll-export.js");
    expect(sonden).toMatch(/seitenRand:\(l,r,ul,ur\)=>/);
    for (const v of ["SEITEN_RAND_L", "SEITEN_RAND_R", "SEITEN_UNTEN_L", "SEITEN_UNTEN_R"]) expect(sonden).toContain(v + "=");
  });

  it("der Host misst die Karten und ruft seitenRand", () => {
    const host = lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx");
    expect(host).toContain(".kol.l");
    expect(host).toContain(".kol.r");
    expect(host).toMatch(/a\.seitenRand\(l, r, ul, ur\)/);
  });

  const zeichner: Array<[string, string, RegExp[]]> = [
    ["Breaking (Gauntlet-Tafeln, Ketten, Balken)", "arena-engine/46-buehne-bilder-showcase-eis-heben-schach-breaking.js", [/12\+SEITEN_RAND_L/, /W-12-SEITEN_RAND_R-bw/, /16\+SEITEN_RAND_L/, /W-16-SEITEN_RAND_R-balkenB/]],
    ["Breaking Tag-Team (Kopf und Bank)", "arena-engine/43-disziplin-breaking-motor.js", [/rand\+SEITEN_RAND_L/, /rand\+SEITEN_RAND_R/]],
    ["Gewichtheben (Anzeigetafel rechts)", "arena-engine/45-buehne-bilder-tennis-fechten-ispy-wettessen.js", [/SEITEN_RAND_R>0&&tafelX\+tafelW>W-SEITEN_RAND_R/, /SEITEN_UNTEN_R\+4/]],
    ["Eiskunstlauf (Zwischenstand links)", "arena-engine/46-buehne-bilder-showcase-eis-heben-schach-breaking.js", [/SEITEN_RAND_L>x0/, /SEITEN_UNTEN_L\+4/]],
    ["Eiskunstlauf (Wiederholungs-PIP rechts)", "arena-engine/46-buehne-bilder-showcase-eis-heben-schach-breaking.js", [/SEITEN_RAND_R>10/, /SEITEN_UNTEN_R\+14/]],
    ["Showcase (Top-3-Tafel links, Applaus-Meter rechts)", "arena-engine/46-buehne-bilder-showcase-eis-heben-schach-breaking.js", [/SEITEN_RAND_L>x0\)\?Math\.min\(H\*0\.55/, /SEITEN_RAND_R>W-mx0/]],
    ["Wettessen (Menue-Plakette links)", "arena-engine/45-buehne-bilder-tennis-fechten-ispy-wettessen.js", [/SEITEN_RAND_L>x0\)\?Math\.min\(H\*0\.45/]],
  ];
  for (const [name, datei, muster] of zeichner) {
    it(`${name} nutzt den Seitenrand`, () => {
      const text = lies(datei);
      for (const m of muster) expect(text).toMatch(m);
    });
  }

  it("Bahn-Chassis: bahnOben() schiebt die Bahnflaeche unter die Kartenunterkante, alle Bahn-Zeichner lesen dieselbe Zahl (06.12.)", () => {
    const schritte = lies("arena-engine/64-bahn-canyon-und-schritte.js");
    expect(schritte).toMatch(/function bahnOben\(\)\{/);
    expect(schritte).toMatch(/SEITEN_RAND_L>0\?SEITEN_UNTEN_L:0/);
    expect(schritte).toMatch(/SEITEN_RAND_R>0\?SEITEN_UNTEN_R:0/);
    expect(schritte).toMatch(/const bahnY=\(b\)=>\{const oben=bahnOben\(\),unten=H\*0\.94;/);
    // die drei Bodenzeichner (Geraden-Bahn/Spurt, Zeitfahren, Zeitfahren-Streckenbild) rechnen mit derselben Oberkante
    const boden = lies("arena-engine/61-boden-kulissen.js");
    expect((boden.match(/const oben=bahnOben\(\), unten=H\*0\.94;/g) || []).length).toBe(3);
    expect(boden).not.toMatch(/const oben=H\*0\.14, unten=H\*0\.94;/);
    expect(lies("public/mockups/battle-mode.engine.js")).toContain("function bahnOben(){");
  });

  it("die Gesamtdatei traegt dieselben Zeichner (Module == Gesamtdatei)", () => {
    const gesamt = lies("public/mockups/battle-mode.engine.js");
    expect(gesamt).toContain("SEITEN_UNTEN_R+4");
    expect(gesamt).toContain("SEITEN_UNTEN_L+4");
    expect(gesamt).toContain("seitenRand:(l,r,ul,ur)=>");
  });
});
