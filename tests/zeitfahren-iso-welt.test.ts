/**
 * ZEITFAHREN ISO (12.12., docs/design/zeitfahren-iso-bauplan-12-12.md): Waechter fuer das Engine-Modul
 * `arena-engine/61-09-zeitfahren-iso-welt.js`. Reine Darstellung: kein Zufall, keine Prozessvariable, kein neues Feld an
 * Laeufer-Objekten, Rueckweg ueber die QA-Schalter, Sonden registriert, Modul im Manifest und in der Gesamtdatei.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const wurzel = join(__dirname, "..");
const modul = readFileSync(join(wurzel, "arena-engine/61-09-zeitfahren-iso-welt.js"), "utf8");
const engine = readFileSync(join(wurzel, "public/mockups/battle-mode.engine.js"), "utf8");
const manifest = JSON.parse(readFileSync(join(wurzel, "arena-engine/reihenfolge.json"), "utf8"));
const code = modul.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n");

describe("Zeitfahren Iso-Welt (Z1 bis Z3)", () => {
  it("ist im Manifest, vor 61-07, mit Etikett time-trial, und in der Gesamtdatei", () => {
    const namen = manifest.module.map((m: { datei: string }) => m.datei);
    const i = namen.indexOf("61-09-zeitfahren-iso-welt.js");
    expect(i).toBeGreaterThan(namen.indexOf("61-06-zeitfahren-boden-strecke.js"));
    expect(i).toBeLessThan(namen.indexOf("61-07-climbing-wand-kulisse.js"));
    expect(manifest.module[i].disziplinen).toEqual(["time-trial"]);
    expect(engine).toContain("function zfIsoKameraUpdate(dt)");
  });
  it("ruft weder Zufall noch Prozessvariable und setzt kein Feld an Laeufern", () => {
    expect(code).not.toMatch(/Math\.random|\brr\(|process\.env/);
    expect(code).not.toMatch(/\b(u|o|ak|fok)\.[A-Za-z_]+\s*=[^=]/);
  });
  it("hat den Rueckweg zur Seitenansicht und die Sonden", () => {
    expect(code).toContain('zfAnsichtQa!=="seite"');
    expect(code).toContain('kernAnsichtQa!=="flach"');
    const sonde = readFileSync(join(wurzel, "arena-engine/64-06-zeitfahren-schritt.js"), "utf8");
    for (const k of ["zfAnsicht:", "zfIsoProbe:", "zfIsoWelt:"]) expect(sonde).toContain(k);
  });
  it("liest die Umrechnung aus KERN_ANSICHTEN und kennt die ganzzahligen Zoomstufen", () => {
    expect(code).toContain("KERN_ANSICHTEN.raute");
    expect(code).toMatch(/ZF_ISO_STUFEN=Object\.freeze\(\{weit:24,mittel:48,nah:72\}\)/);
  });
  it("haelt die Schnittregeln: Ansage 1,0 s, mindestens 3 s zwischen harten Schnitten", () => {
    expect(code).toContain("rennT-k.cutSeit>=3");
    expect(code).toContain("k.cutBis=rennT+1.0");
  });
});
