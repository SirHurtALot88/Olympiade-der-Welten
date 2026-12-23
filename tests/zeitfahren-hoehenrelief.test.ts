/**
 * ZEITFAHREN HOEHENRELIEF (14.12.): Waechter fuer `arena-engine/61-10-zeitfahren-hoehenrelief.js` und seine Haken in 61-09 / 61-06.
 * Reine Darstellung: Bild = Wertung (Hoehe des Weges bleibt zfHoehe aus den Zonen der Rechnung), kein Zufall, kein Feld an Laeufern,
 * Tiefensortierung und Profil sind eingehaengt. Die Bilder prueft die Sichtpruefung (docs/design/zeitfahren-hoehenrelief-14-12.md).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const wurzel = join(__dirname, "..");
const lies = (p: string) => readFileSync(join(wurzel, p), "utf8");
const ohneKommentar = (t: string) => t.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n");
const relief = lies("arena-engine/61-10-zeitfahren-hoehenrelief.js");
const welt = lies("arena-engine/61-09-zeitfahren-iso-welt.js");
const profil = lies("arena-engine/61-06-zeitfahren-boden-strecke.js");
const engine = lies("public/mockups/battle-mode.engine.js");
const manifest = JSON.parse(lies("arena-engine/reihenfolge.json"));
const reliefCode = ohneKommentar(relief);

describe("Zeitfahren Hoehenrelief (61-10)", () => {
  it("steht im Manifest direkt hinter der Iso-Welt, ist time-trial-eigen und in der Gesamtdatei", () => {
    const namen: string[] = manifest.module.map((m: { datei: string }) => m.datei);
    const i = namen.indexOf("61-10-zeitfahren-hoehenrelief.js");
    expect(i).toBe(namen.indexOf("61-09-zeitfahren-iso-welt.js") + 1);
    expect(manifest.module[i].disziplinen).toEqual(["time-trial"]);
    expect(engine).toContain("function zfRRelief(w,G,SV)");
    expect(engine).toContain("function zfRVerdeckung(key,x0,y0,x1,y1)");
  });
  it("ist reine Darstellung: kein Zufall, keine Prozessvariable, keine Felder an Laeufern, keine Wertungsgroessen geschrieben", () => {
    expect(reliefCode).not.toMatch(/Math\.random|\brr\(|process\.env/);
    expect(reliefCode).not.toMatch(/\b(u|o|ak|fok)\.[A-Za-z_]+\s*=[^=]/);
    expect(reliefCode).not.toMatch(/\b(rennT|rennFertig|bahnFokus|LAEUFER)\s*(=[^=]|\.push|\.splice)/);
  });
  it("Bild = Wertung: die Hoehe des Weges ist zfHoehe(pos) aus den Zonen, nur der Massstab ist ZFR_PXM", () => {
    expect(welt).toContain("roh[k]=zfHoehe(rf[k])*ZF_ISO_HM*ZFR_PXM");
    expect(relief).toMatch(/const ZFR_PXM=36;/);
    // das Profil unten liest dieselbe Funktion und dieselbe Zonenliste
    expect(profil).toContain("const profY=f=>yB-zfHoehe(f)/hMax*hPx;");
    expect(reliefCode).toContain("zfHoehe(z.bis)-zfHoehe(z.von)");
    expect(reliefCode).toContain("BA().gelaende");
  });
  it("eine Hoehenlinie je Profilmeter, Kopfraum des Atlas reicht fuer den hoechsten Gipfel", () => {
    expect(relief).toContain("const ZFR_LINIE=ZFR_PXM;");
    const pxm = Number(/const ZFR_PXM=(\d+);/.exec(relief)?.[1]);
    const ay0 = Number(/const ZFH_AY0=(\d+);/.exec(welt)?.[1]);
    const hoechsteZone = 75 * 0.08;   // zwei Anstiege (+50) minus ein Gefaelle (-25), ZF_ISO_HM
    expect(ay0).toBeGreaterThanOrEqual(hoechsteZone * pxm * 1.8);
  });
  it("Tiefensortierung ist eingehaengt: Tiefenbild im Atlas, Laeufer und Requisiten werden von Gelaende davor zugedeckt", () => {
    expect(welt).toContain("return {atl,GA,GB,tiefe:TF};");
    expect(welt).toContain("zfRTiefeDreieck(TF,AW,AH,Pp,dk)");
    expect(welt).toContain("zfRTiefeDreieck(TR,AW,AH,");
    expect(welt).toContain("zfRRunde();");
    expect(welt).toContain("zfRLaeuferMerken(u,platz,f)");
    expect(welt).toMatch(/zfRVerdeckung\(s\.key,bx,by,bx\+bw,by\+bh\)/);
    expect(welt).toContain("zfRZuruecksetzen()");
  });
  it("Gelaende und See: Berg aus der Wegehoehe, See nur im Tal, Sockel der Insel eben", () => {
    expect(welt).toContain("let h=RM.hoehe(x,y,hr,dr);");
    expect(welt).toContain("*RM.tal(x,y);");
    expect(welt).not.toMatch(/za-160|zb-160/);
    expect(relief).toContain("const ZFR_SOCKEL=-170;");
  });
  it("Karte und Profil ruecken mit dem hoeheren Profilstreifen", () => {
    expect(profil).toContain("ZFR_PROFIL_EXTRA");
    expect(welt).toContain("H-52-ZFR_PROFIL_EXTRA-8");
    expect(welt).toContain("H-52-ZFR_PROFIL_EXTRA-(zeilen.length-q)*19");
  });
  it("Geisterbild (20.12.): ganz verdeckte Laeufer scheinen am Szenenende durchs Gelaende, Requisiten nie", () => {
    // Merken im Sprite-Block (65-02, nur Iso, nicht fuer Ausgeschiedene), Zeichnen nach der Szene (zfIsoSzeneRest), Abschalter in der Sonde
    const bahn = lies("arena-engine/65-02-bahn-zeichnen-streckenband.js");
    // Ausnahme (23.12.): wer verletzt am Boden liegt, wird ohnehin ganz obenauf gezeichnet (64-09), ein stehender Geist daneben zerriss die Figur
    expect(bahn).toMatch(/if\(zfIsoAn&&!raus&&u\.fertig==null&&!\(zfVmHier&&zfVmAnim\(u\)\)\)zfRGeistMerken\(parcSpriteArg,x,y\);/);
    expect(welt).toMatch(/zfIsoSzeneBis\(1e9\); zfRGeisterZeichnen\(\);/);
    expect(relief).toMatch(/const ZFR_GEIST_AB=0\.35, ZFR_GEIST_VOLL=0\.8, ZFR_GEIST_ALPHA=0\.75;/);
    expect(relief).toContain("function zfRGeistMerken(arg,x,y)");
    expect(relief).toContain("const n=zfRAusstehend;");
    expect(relief).toContain("function zfRProbe(alt,hart)");
    // die harte Deckung bleibt wie sie war (Requisiten und Teilverdeckung): kein Deckkraft-Zweig in zfRVerdeckung
    const verdeckung = relief.slice(relief.indexOf("function zfRVerdeckung("), relief.indexOf("// Laeufer: zfIsoSchluessel"));
    expect(verdeckung).not.toMatch(/globalAlpha/);
    expect(engine).toContain("function zfRGeisterZeichnen()");
  });
});
