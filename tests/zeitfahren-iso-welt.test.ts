/**
 * ZEITFAHREN ISO (12.12., docs/design/zeitfahren-iso-bauplan-12-12.md): Waechter fuer das Engine-Modul
 * `arena-engine/61-09-zeitfahren-iso-welt.js`. Reine Darstellung: kein Zufall, keine Prozessvariable, kein neues Feld an
 * Laeufer-Objekten, Rueckweg ueber die QA-Schalter, Sonden registriert, Modul im Manifest und in der Gesamtdatei.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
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

  // H2 (13.12.): Welt "hoellenschlund" (gemalte Wege, Fassung D)
  describe("Welt hoellenschlund (H2)", () => {
    it("steht als Daten in ZF_ISO_WELTEN und wird ueber die Kulisse etappe-vulkan gewaehlt", () => {
      expect(code).toMatch(/hoellenschlund:Object\.freeze\(\{name:"Höllenschlund"/);
      expect(code).toContain('"etappe-vulkan":"hoellenschlund"');
      expect(code).toContain("thema.gemalt");
      expect(code).toContain("zfIsoWeltQa");
      const sonde = readFileSync(join(wurzel, "arena-engine/64-06-zeitfahren-schritt.js"), "utf8");
      expect(sonde).toContain("zfIsoWelt:(id)=>");
      expect(engine).toContain("function zfHAtlas(w)");
    });
    it("laedt jedes Bild lokal aus public/sprites (kein Fremdhost) und die Dateien gibt es", () => {
      const block = /const ZFH_BILDER=\{([\s\S]*?)\};/.exec(modul)?.[1] ?? "";
      const pfade = [...block.matchAll(/"(welten\/[^"]+\.png)"/g)].map((m) => m[1]);
      expect(pfade.length).toBeGreaterThanOrEqual(15);
      for (const pfad of pfade) expect(existsSync(join(wurzel, "public/sprites", pfad)), pfad).toBe(true);
      expect(code).not.toMatch(/https?:\/\//);
      expect(code).toContain('engineBild("../sprites/"+ZFH_BILDER[name])');
    });
    it("die Quelle der gemalten Bilder ist vermerkt", () => {
      const q = JSON.parse(readFileSync(join(wurzel, "public/sprites/welten/hoellenschlund-iso/quellen.json"), "utf8"));
      expect(String(q.quelle)).toContain("PixelLab");
    });
    it("Laeufer stehen dort, wo die Rechnung sie hat: wp(u.pos) liest die Zonenhoehe zfHoehe, Hoehen nur aus der Welt, kein Zufall", () => {
      expect(code).toContain("roh[k]=zfHoehe(rf[k])*ZF_ISO_HM*ZFR_PXM");   // 14.12.: Massstab aus 61-10 (Hoehenrelief), die Hoehe bleibt zfHoehe
      expect(code).toContain("zfIsoFuss");
      expect(code).not.toMatch(/Math\.random|\brr\(/);
    });
    it("fehlendes Bild gibt einen Platzhalter, keinen Absturz (Atlas-Fehler wird gefangen)", () => {
      expect(code).toContain("atlasFehler");
      expect(code).toMatch(/try\{ w\.atlas=zfHAtlas\(w\); \}catch\(e\)/);
    });
  });
});
