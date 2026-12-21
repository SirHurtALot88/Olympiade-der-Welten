/**
 * SICHT-WAECHTER (13.12., Chris: "Bild = Wertung"; docs/regeln/sicht-waechter.md): Pruefungen auf der Spur eines ganzen Rennens aus dem Node-Motor.
 *  A. Selbsttest: jede Pruefung bleibt bei einer guten Spur gruen und wird bei einer ABSICHTLICH KAPUTTEN Spur rot (sonst waechst ein Waechter, der nie anschlaegt).
 *  B. Echte Rennen (Zeitfahren, Feld-Etappen, Grosse Staffel): Naehe, Blick, Kamera, Weg, je eigene Datei (arena-sicht-waechter-*.test.ts, Aufteilung 21.12.).
 *     Bekannte Fehler stehen in ERWARTET_ROT (lib/battle/sicht-waechter.ts); alles andere muss gruen sein.
 *  C. Die Sonde ist reine Anzeige: sie aendert weder das Ergebnis eines Spiels noch bleibt ein QA-Schalter haengen.
 * Neue Disziplin: einen Eintrag in DISZIPLINEN einer dieser Dateien (oder eine neue Datei mit echteRennen(...)), dessen Motor dieselbe Spur schreibt (docs/regeln/sicht-waechter.md).
 */
import { createHash } from "node:crypto";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  BLICK_SCHLUESSEL_WINKEL, KONTAKT_ARTEN, PRUEFUNGEN, SICHT_GRENZEN,
  pruefeBlick, pruefeKamera, pruefeKarte, pruefeNaehe, pruefeWeg,
  type SichtBild, type SichtSpur,
} from "@/lib/battle/sicht-waechter";

import { oeffneSichtSeite } from "../scripts/lib/sicht-waechter-lauf.mjs";

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");

// ---------------------------------------------------------------------------------------------------------------- A. Selbsttest
/** Eine kleine, gute Spur: zwei Laeufer, Nummer 1 laeuft nach rechts und tackelt Nummer 2 aus 1 m, beide stehen im Bild, der Weg ist frei. */
function gute(): SichtSpur {
  const bilder: SichtBild[] = [];
  for (let i = 0; i < 80; i++) {
    const t = +(i * 0.05).toFixed(2);
    const sperre2 = t >= 1.0 && t < 1.3 ? "raus" : null;
    bilder.push({
      t, fig: 88, kamera: [0, 0], einstellung: "Verfolgerfahrt", stufe: "mittel",
      laeufer: [
        { id: 1, x: 500, y: 300, wx: 0.1 * i, wy: 0, st: "lauf", sperre: null, blick: 3, dd: -1, pos: 0.1 },
        { id: 2, x: 540, y: 310, wx: 0.1 * i + 1, wy: 0, st: "lauf", sperre: sperre2, blick: 3, dd: sperre2 ? 1.5 : -1, pos: 0.1 },
      ],
    });
  }
  return {
    saat: 1, kontakt: "neu", iso: true, welt: "test", gemalt: true, ds: 4.38, blickStufen: 8, bildB: 1240, bildH: 470, bilder,
    ereignisse: [{ t: 1.0, art: "raus", akteur: 1, ziel: 2, rechnungM: 1.0, bodenM: 1.2, bildPx: 40, dauerAnzS: 1.3 }],
  };
}
const kopie = (s: SichtSpur): SichtSpur => JSON.parse(JSON.stringify(s));
const alleLaeufer = (s: SichtSpur, von: number, bis: number, f: (l: SichtBild["laeufer"][number]) => void) => { for (const b of s.bilder) if (b.t >= von && b.t < bis) for (const l of b.laeufer) f(l); };

describe("Sicht-Waechter, Selbsttest: gute Spur gruen, kaputte Spur rot", () => {
  it("die gute Spur besteht alle Pruefungen", () => {
    const s = gute();
    for (const [name, f] of Object.entries(PRUEFUNGEN)) expect(f(s), name).toEqual([]);
  });

  describe("Naehe", () => {
    it("Rechnung zu weit (24 m statt 1 m) wird rot, Boden und Bild jeweils einzeln auch", () => {
      for (const feld of ["rechnungM", "bodenM", "bildPx"] as const) {
        const s = kopie(gute()); s.ereignisse[0][feld] = 400;
        const b = pruefeNaehe(s);
        expect(b.length, feld).toBe(1);
        expect(b[0].pruefung).toBe("naehe");
      }
    });
    it("genau an der Grenze ist noch gruen, knapp darueber rot", () => {
      const s = kopie(gute()); s.ereignisse[0].rechnungM = SICHT_GRENZEN.koerperlaengeM;
      expect(pruefeNaehe(s)).toEqual([]);
      s.ereignisse[0].rechnungM = SICHT_GRENZEN.koerperlaengeM + 0.1;
      expect(pruefeNaehe(s)).toHaveLength(1);
    });
    it("jede Kontaktart ist erfasst, Vorbeifahrten (platz, tuer, ueberholt) nicht", () => {
      for (const art of Object.keys(KONTAKT_ARTEN)) { const s = kopie(gute()); s.ereignisse[0].art = art; s.ereignisse[0].rechnungM = 30; expect(pruefeNaehe(s), art).toHaveLength(1); }
      for (const art of ["platz", "tuer", "ueberholt"]) { const s = kopie(gute()); s.ereignisse[0].art = art; s.ereignisse[0].rechnungM = 30; expect(pruefeNaehe(s), art).toEqual([]); }
    });
  });

  describe("Blick", () => {
    it("Figur laeuft nach rechts, zeigt nach oben: rot", () => {
      const s = kopie(gute()); alleLaeufer(s, 0, 99, (l) => { if (l.id === 1) l.blick = 0; });
      const b = pruefeBlick(s);
      expect(b.length).toBeGreaterThan(0);
      expect(b[0].text).toContain("Laeufer 1");
    });
    it("Figur laeuft nach links (180 Grad), zeigt nach rechts: rot (der Fall der Kehren im Zeitfahren)", () => {
      const s = kopie(gute()); s.bilder.forEach((b, i) => b.laeufer.forEach((l) => { if (l.id === 1) l.wx = -0.1 * i; }));
      expect(pruefeBlick(s).length).toBeGreaterThan(0);
    });
    it("nur ein kurzer Ausrutscher (zwei Messbilder) ist kein Befund, die Richtung muss anhalten", () => {
      const s = kopie(gute()); let n = 0; alleLaeufer(s, 2.0, 99, (l) => { if (l.id === 1 && n < 2) { l.blick = 0; n++; } });
      expect(pruefeBlick(s)).toEqual([]);
    });
    it("die erlaubte Abweichung haengt an der Zahl der Richtungen: 70 Grad daneben geht bei 4 nicht durch, 45 Grad geht bei 8 durch", () => {
      const winkel = (grad: number) => { const s = kopie(gute()); const r = (grad * Math.PI) / 180; s.bilder.forEach((b, i) => b.laeufer.forEach((l) => { if (l.id === 1) { l.wx = 0.1 * i * Math.cos(r); l.wy = 0.1 * i * Math.sin(r); l.blick = 3; } })); return s; };
      const s45 = winkel(45); s45.blickStufen = 8; expect(pruefeBlick(s45)).toEqual([]);
      const s60 = winkel(60); s60.blickStufen = 8; expect(pruefeBlick(s60).length).toBeGreaterThan(0);
      const s60v = winkel(60); s60v.blickStufen = 4; expect(pruefeBlick(s60v)).toEqual([]);
      const s75v = winkel(75); s75v.blickStufen = 4; expect(pruefeBlick(s75v).length).toBeGreaterThan(0);
    });
    it("Kurve (Haarnadel): dreht die Bewegung im Fenster um mehr als 60 Grad, zaehlt die Richtung der zweiten Haelfte; auf gerader Strecke bleibt dieselbe Abweichung rot", () => {
      // 30 Bilder nach links (180 Grad), dann knickt die Bewegung scharf nach oben-rechts (300 Grad); die Figur zeigt bis Bild 34 nach links (Schluessel 1), danach nach rechts (Schluessel 3)
      const kurve = (knick: boolean) => {
        const s = kopie(gute()); s.blickStufen = 4;
        let x = 0, y = 0;
        s.bilder.forEach((b, i) => b.laeufer.forEach((l) => {
          if (l.id !== 1) return;
          const grad = knick && i >= 30 ? 300 : 180, r = (grad * Math.PI) / 180;
          x += 0.3 * Math.cos(r); y += 0.3 * Math.sin(r); l.wx = x; l.wy = y; l.blick = knick ? (i < 35 ? 1 : 3) : 3;
        }));
        return s;
      };
      expect(pruefeBlick(kurve(true)).length, "echte Kurve, Figur schaut dorthin, wohin sie gerade laeuft").toBe(0);
      expect(pruefeBlick(kurve(false)).length, "gerade Strecke nach links, Figur schaut nach rechts: rot").toBeGreaterThan(0);
    });
    it("gemischte Spuren: eine Vier-Richtungs-Figur darf bis blickVierRichtungenGrad daneben liegen, eine Acht-Richtungs-Figur nicht", () => {
      const winkel = (grad: number, blick: number, gemischt: boolean) => { const s = kopie(gute()); s.blickStufen = 8; s.blickGemischt = gemischt; const r = (grad * Math.PI) / 180; s.bilder.forEach((b, i) => b.laeufer.forEach((l) => { if (l.id === 1) { l.wx = 0.1 * i * Math.cos(r); l.wy = 0.1 * i * Math.sin(r); l.blick = blick; } })); return s; };
      expect(pruefeBlick(winkel(70, 3, true))).toEqual([]);
      expect(pruefeBlick(winkel(70, 3, false)).length).toBeGreaterThan(0);
      expect(pruefeBlick(winkel(70, 10, true)).length).toBeGreaterThan(0);
      expect(pruefeBlick(winkel(95, 3, true)).length).toBeGreaterThan(0);
    });
    it("wer steht, wer gesperrt ist oder nicht gezeichnet wird, wird nicht beurteilt", () => {
      const s = kopie(gute()); alleLaeufer(s, 0, 99, (l) => { if (l.id === 1) l.blick = 0; });
      const stehend = kopie(s); stehend.bilder.forEach((b) => b.laeufer.forEach((l) => { l.wx = 0; l.wy = 0; })); expect(pruefeBlick(stehend)).toEqual([]);
      const gesperrt = kopie(s); alleLaeufer(gesperrt, 0, 99, (l) => { l.sperre = "raus"; }); expect(pruefeBlick(gesperrt)).toEqual([]);
      const ungezeichnet = kopie(s); alleLaeufer(ungezeichnet, 0, 99, (l) => { l.blick = null; }); expect(pruefeBlick(ungezeichnet)).toEqual([]);
    });
    it("alle Schluessel der Engine haben einen Winkel", () => { for (const k of [0, 1, 2, 3]) expect(BLICK_SCHLUESSEL_WINKEL[k]).toBeDefined(); });
  });

  describe("Kamera", () => {
    it("das Ziel liegt waehrend des Ereignisses ausserhalb des Bildes: rot", () => {
      const s = kopie(gute()); alleLaeufer(s, 0.9, 99, (l) => { if (l.id === 2) l.x = 3000; });
      const b = pruefeKamera(s);
      expect(b).toHaveLength(1);
      expect(b[0].text).toContain("Ziel 2");
    });
    it("der Akteur oben abgeschnitten (Kopf ueber dem Rand): rot", () => {
      const s = kopie(gute()); alleLaeufer(s, 0.9, 99, (l) => { if (l.id === 1) l.y = 40; });
      expect(pruefeKamera(s)).toHaveLength(1);
    });
    it("kameraAbS verschiebt den Beginn der Pflicht (Regie meldet verzoegert): davor darf es fehlen, danach nicht", () => {
      const s = kopie(gute()); s.ereignisse[0].kameraAbS = 0.2; alleLaeufer(s, 1.0, 1.0 + 0.15, (l) => { if (l.id === 2) l.x = 3000; });
      expect(pruefeKamera(s)).toEqual([]);
      const spaet = kopie(gute()); spaet.ereignisse[0].kameraAbS = 0.2; alleLaeufer(spaet, 1.2, 99, (l) => { if (l.id === 2) l.x = 3000; });
      expect(pruefeKamera(spaet)).toHaveLength(1);
    });
    it("nach dem Ereignis darf die Kamera weg sein, und ein Sprung in der Schonfrist ist erlaubt", () => {
      const s = kopie(gute()); alleLaeufer(s, 3.0, 99, (l) => { l.x = 3000; });
      expect(pruefeKamera(s)).toEqual([]);
      const f = kopie(gute()); alleLaeufer(f, 1.0, 1.0 + SICHT_GRENZEN.kameraSchonfristS - 0.01, (l) => { l.x = 3000; });
      expect(pruefeKamera(f)).toEqual([]);
    });
  });

  describe("Karte (Support)", () => {
    // Gute Spur mit einem Anschieben von 1 an 2 bei t = 1,0 und der zugehoerigen Karte (steht von 1,05 bis 1,85, beide im Bild).
    const mitKarte = () => {
      const s = kopie(gute());
      s.ereignisse = [{ t: 1.0, art: "anschieben", akteur: 1, ziel: 2, rechnungM: 0.5, bodenM: 1.0, bildPx: 40, dauerAnzS: 3 }];
      s.karten = [{ t: 1.05, bis: 1.85, akteur: 1, ziel: 2, art: "anschieben", ereignisT: 1.0 }];
      return s;
    };
    it("Karte mit beiden Figuren im Bild: gruen", () => { expect(pruefeKarte(mitKarte())).toEqual([]); });
    it("Spur ohne Karten-Feld (andere Disziplinen): nichts zu pruefen", () => { expect(pruefeKarte(gute())).toEqual([]); });
    it("die Karte steht, aber das Ziel ist aus dem Bild (der Fund vom 20.12.: Karte nennt zwei Namen, die Kamera zeigt eine andere Figur): rot", () => {
      const s = mitKarte(); alleLaeufer(s, 1.05, 99, (l) => { if (l.id === 2) l.x = 3000; });
      const b = pruefeKarte(s);
      expect(b.length).toBeGreaterThan(0);
      expect(b[0].pruefung).toBe("karte");
      expect(b[0].text).toContain("Ziel 2");
    });
    it("die Karte steht, waehrend die Kamera ein ANDERES Paar im Halt haelt (beide Figuren am Bildrand noch im Bild): rot", () => {
      const s = mitKarte(); for (const b of s.bilder) if (b.t >= 1.05 && b.t <= 1.85) b.halt = [7, 8];
      expect(pruefeKarte(s).length).toBeGreaterThan(0);
    });
    it("der Akteur fehlt nur kurz am Ende (Nachlauf bis karteAussenS): erlaubt, laenger: rot", () => {
      const kurz = mitKarte(); alleLaeufer(kurz, 1.85 - 0.05, 99, (l) => { if (l.id === 1) l.x = 3000; });
      expect(pruefeKarte(kurz)).toEqual([]);
      const lang = mitKarte(); alleLaeufer(lang, 1.2, 99, (l) => { if (l.id === 1) l.x = 3000; });
      expect(pruefeKarte(lang).length).toBeGreaterThan(0);
    });
    it("Paar im Bild, aber keine Karte und kein anderes Support-Ereignis, das sie abgeloest haette: rot", () => {
      const s = mitKarte(); s.karten = [];
      const b = pruefeKarte(s);
      expect(b).toHaveLength(1);
      expect(b[0].text).toContain("Support-Karte fehlt");
    });
    it("haelt die Kamera in der Wartezeit ein ANDERES Paar (Abprall), braucht das Support-Paar keine Karte, auch wenn es im Bild steht; haelt sie dasselbe Paar, schon", () => {
      const s = mitKarte(); s.karten = []; for (const b of s.bilder) if (b.t >= 0.9 && b.t <= 2.2) b.halt = [7, 8];
      expect(pruefeKarte(s)).toEqual([]);
      const gleich = mitKarte(); gleich.karten = []; for (const b of gleich.bilder) if (b.t >= 0.9 && b.t <= 2.2) b.halt = [2, 1];
      expect(pruefeKarte(gleich)).toHaveLength(1);
    });
    it("ein gleichzeitiges zweites Support-Ereignis loest die Karte ab (eine Karte je Moment): gruen; steht das Paar nicht im Bild, braucht es keine Karte", () => {
      const s = mitKarte(); s.karten = [];
      s.ereignisse.push({ t: 1.05, art: "hilfe", akteur: 2, ziel: 1, rechnungM: 0.5, bodenM: 1.0, bildPx: 40, dauerAnzS: 1.5 });
      s.karten = [{ t: 1.1, bis: 1.9, akteur: 2, ziel: 1, art: "hilfe", ereignisT: 1.05 }];
      expect(pruefeKarte(s)).toEqual([]);
      const weg = mitKarte(); weg.karten = []; alleLaeufer(weg, 0, 99, (l) => { if (l.id === 2) l.x = 3000; });
      expect(pruefeKarte(weg)).toEqual([]);
    });
  });

  describe("Weg", () => {
    it("ein Laeufer steht ohne Grund einen Meter neben dem Weg: rot", () => {
      const s = kopie(gute()); alleLaeufer(s, 0.5, 1.5, (l) => { if (l.id === 1) l.dd = 1.0; });
      const b = pruefeWeg(s);
      expect(b).toHaveLength(1);
      expect(b[0].text).toContain("Laeufer 1");
    });
    it("beim Rausschub und beim Lava-Sturz ist es erlaubt (Grund), mit einer anderen Sperre nicht", () => {
      for (const art of ["raus", "sturz"]) { const s = kopie(gute()); alleLaeufer(s, 0.5, 1.5, (l) => { if (l.id === 1) { l.dd = 1.0; l.sperre = art; } }); expect(pruefeWeg(s), art).toEqual([]); }
      const s = kopie(gute()); alleLaeufer(s, 0.5, 1.5, (l) => { if (l.id === 1) { l.dd = 1.0; l.sperre = "platz"; } });
      expect(pruefeWeg(s)).toHaveLength(1);
    });
    it("Sperre gang (Wartende und Anlaufende gehen frei, Abgeloeste gehen zur Bank) ist erlaubt", () => {
      const s = kopie(gute()); alleLaeufer(s, 0.5, 1.5, (l) => { if (l.id === 1) { l.dd = 1.0; l.sperre = "gang"; } });
      expect(pruefeWeg(s)).toEqual([]);
    });
    it("eine Welt ohne gezeichneten Weg wird nicht beurteilt, und ein Laeufer am Ende der Spur wird noch gemeldet", () => {
      const s = kopie(gute()); s.gemalt = false; alleLaeufer(s, 0, 99, (l) => { l.dd = 5; }); expect(pruefeWeg(s)).toEqual([]);
      const e = kopie(gute()); alleLaeufer(e, 3.0, 99, (l) => { if (l.id === 2) l.dd = 2; }); expect(pruefeWeg(e)).toHaveLength(1);
    });
  });
});

// B. Echte Rennen: aufgeteilt in tests/arena-sicht-waechter-{zeitfahren,feld-etappe1,feld-etappe23,staffel}.test.ts (21.12.), gemeinsamer Kern tests/helpers/sicht-waechter-rennen.ts.

// ---------------------------------------------------------------------------------------------------------------- C. Reine Anzeige
describe("Sicht-Waechter, die Sonde veraendert nichts", () => {
  it("Ergebnis von spieleBahn(time-trial) und die Spur selbst sind vor und nach einem Sonden-Lauf gleich", async () => {
    const seite = await oeffneSichtSeite(MOCKUPS);
    try {
      const h = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
      const A = seite.arena();
      const vorher = h(A.spieleBahn("time-trial", 7));
      const spur1 = h(seite.spur({ saat: 7 }));
      const dazwischen = h(A.spieleBahn("time-trial", 7));
      const spur2 = h(seite.spur({ saat: 7 }));
      expect(dazwischen).toBe(vorher);
      expect(spur2).toBe(spur1);
      expect(A.bahnKontakt(null), "kein QA-Schalter bleibt haengen").toBe(null);
    } finally { seite.schliessen(); }
  }, 120000);
});
