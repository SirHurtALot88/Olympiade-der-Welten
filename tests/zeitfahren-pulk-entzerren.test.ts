import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * PULK ENTZERREN (19.12., Benchmark-Runde 1, Mangel „Figuren verdecken sich im Pulk beim Massenstart“): reine ANZEIGE, die Wertung bleibt (Fingerabdruck).
 * Wortlaut-Wächter: das Gezeichnete und Tiefensortierte liest zfIsoFussAnz (mit Versatz), die Wertung (Windschatten, Kontakt-Nähe) liest weiter zfIsoFuss.
 */
const lies = (datei: string) => readFileSync(join(process.cwd(), "arena-engine", datei), "utf8");
const iso = lies("61-09-zeitfahren-iso-welt.js");
const rf = lies("61-12-zeitfahren-rundfahrt.js");

describe("Zeitfahren: Pulk entzerren (19.12.)", () => {
  it("Bildposition und Tiefensortierung nehmen den Anzeige-Fuss", () => {
    expect(iso).toMatch(/function zfIsoXY\(u,platz\)\{\s*const f=zfIsoFussAnz\(u,platz\)/);
    expect(iso).toContain("const zfIsoSchluessel=(u,platz)=>{ const f=zfIsoFussAnz(u,platz);");
  });
  it("die Wertung (Windschatten) liest den echten Fuss ohne Versatz", () => {
    expect(rf).toContain("const f=zfIsoFuss(u,-1); return [f.gx,f.gy];");
    expect(rf).not.toContain("zfIsoFussAnz");
  });
  it("Versatz nur im Massenstart der Feld-Etappe, nie am Läufer-Objekt, mit Grenzen", () => {
    expect(iso).toContain("if(zfEntzAus||!zfRfGridAn())return null;");
    expect(iso).toMatch(/ZF_ENTZ_LAENGS=[\d.]+, ZF_ENTZ_RAND_PLUS=[\d.]+, ZF_ENTZ_MAX=[\d.]+/);
    expect(iso).toContain("if(zfKontaktVersatz(u,1))continue;");
    expect(iso).not.toMatch(/\bu\.entz/);
  });
});
