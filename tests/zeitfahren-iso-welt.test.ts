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
    expect(manifest.module[i].disziplinen).toEqual(["time-trial", "staffel"]);   // Staffel nutzt die Zeitfahr-Gebiete (#2528)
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
    expect(code).toMatch(/ZF_ISO_STUFEN=Object\.freeze\(\{weit:24,mittel:48,nah:72,kontakt:96\}\)/);
  });
  it("haelt die Schnittregeln: Ansage 1,0 s, mindestens 3 s zwischen harten Schnitten", () => {
    expect(code).toContain("rennT-k.cutSeit>=(zfRfGridAn()?1.0:3)");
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
      expect(code).toContain('engineBild("../sprites/"+liste[name])');
      expect(code).toContain("Object.assign({},ZFH_BILDER,ZFH_REQ_HOELLE.bilder,{r_tor8:");   // seit 14.12.: Hoelle-Bilder plus eingebettete Requisiten, seit S1 (#2272) plus das breite Tor r_tor8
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
  // Gebiete (13.12.): drei weitere gemalte Welten auf der Bauart des Hoellenschlunds, Daten statt Code; Gefahr je Gebiet
  describe("Gebiete Frostpass, Wuestenpfad, Moorwald", () => {
    const gebiete = ["frostpass", "wuestenpfad", "moorwald"];
    const tabelle = /const ZFH_GEBIET=Object\.freeze\(\{([\s\S]*?)\n  \}\);/.exec(modul)?.[1] ?? "";
    it("stehen als Welten-Eintraege und in der Kulissen-Zuordnung (Berg/Pass, Hitze, Mittelgebirge/Weinberg)", () => {
      for (const g of gebiete) {
        expect(code).toMatch(new RegExp(g + ":zfHGebietEintrag\\("));
        expect(tabelle).toContain(g + ":Object.freeze({");
        expect(tabelle).toContain("zfHGebietBilder(\"" + g + "\"");   // seit 14.12. mit eingebetteten Requisiten (req:...) vor den Bildern
      }
      const zuordnung = /ZF_ISO_WELT_JE_KULISSE=Object\.freeze\(\{([\s\S]*?)\}\);/.exec(modul)?.[1] ?? "";
      for (const k of ["bergzeitfahren-alpen", "etappe-pass", "abfahrt-kamm", "wueste-hitze", "etappe-mittelgebirge", "huegel-weinberge"]) expect(zuordnung).toContain('"' + k + '":');
      expect(zuordnung).toContain('"etappe-vulkan":"hoellenschlund"');
    });
    it("jede Bilddatei der drei Gebiete gibt es lokal unter public/sprites, mit vermerkter Quelle", () => {
      const ordner: Record<string, string> = { frostpass: "zf-frostpass", wuestenpfad: "zf-wuestenpfad", moorwald: "zf-moorwald" };
      const props: Record<string, string[]> = {
        frostpass: ["tanne", "kristall", "knochen", "fackel", "statue"],
        wuestenpfad: ["kaktus", "rippen", "obelisk", "fels", "palme"],
        moorwald: ["baum", "pilz", "grab", "laterne", "wurzel"],
      };
      for (const g of gebiete) {
        const d = join(wurzel, "public/sprites/welten", ordner[g]);
        const namen = ["boden", "weg", "steg", "gefahr", "klippe", "horizont", "zentrum", "tor", "tafel", "t_zuschauer_a", "t_zuschauer_b", ...props[g].map((p) => "t_" + p)];
        for (const n of namen) expect(existsSync(join(d, n + ".png")), g + "/" + n).toBe(true);
        const q = JSON.parse(readFileSync(join(d, "quellen.json"), "utf8"));
        expect(String(q.quelle)).toContain("PixelLab");
      }
    });
    it("die Gefahr heisst je Gebiet anders; Node-Motor und Hoellenschlund bleiben bei der Lava", () => {
      expect(code).toContain('const ZFH_GEFAHR_HOELLE=Object.freeze({wort:"Lava",titel:"Lava-Sturz",fall:"in die Lava"');
      for (const w of ["Gletscherspalte", "Treibsand", "Sumpf", "Schlucht"]) expect(code).toContain('wort:"' + w + '"');
      // ohne Kulisse (zfSeite() falsch) liefert zfGefahr() die Lava
      expect(code).toMatch(/function zfGefahr\(\)\{\s*try\{ if\(zfSeite\(\)\)\{[^}]*\}[^}]*\}catch\(e\)\{\}\s*return ZFH_GEFAHR_HOELLE;/);
      const schritt = readFileSync(join(wurzel, "arena-engine/64-06-zeitfahren-schritt.js"), "utf8");
      expect(schritt).toContain('"+zfGefahr().fall+"');
      expect(schritt).not.toContain("in die Lava —");
    });
    it("jedes Gebiet hat Farben, Wetter und eine Bilderliste (nichts Feuriges fest eingebaut)", () => {
      for (const g of gebiete) {
        const teil = tabelle.slice(tabelle.indexOf("    " + g + ":Object.freeze({"));
        for (const k of ["himmel:", "dunst:", "effekt:", "gefahr:", "lichtTon:", "russ:", "ufer:", "schlund:", "geroell:", "steg:"]) expect(teil, g + " " + k).toContain(k);
      }
      expect(code).toContain("const wid=zfIsoF.welt.welt, im=zfHBild(s.name,wid)");
    });
  });
});
