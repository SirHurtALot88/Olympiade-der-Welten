import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * KERN-BUEHNE B1 (12.12., docs/design/kern-b1-buehne-12-12.md): das Engine-Modul `arena-engine/61-00-kern-buehne-raute.js`.
 * Das Modul ist ein Textabschnitt der Engine-IIFE (kein eigenes JS-Modul); der Test setzt es mit Attrappen der wenigen
 * Engine-Namen zusammen, die es liest, und prueft Umrechnung, Tiefensortierung, Kachelkarte und Kuerzel in Zahlen. Dazu die
 * Verträge: nur TDM, kein rr()/Zufall, keine neuen Felder an Laeufer- oder Spielerobjekten.
 */
const wurzel = process.cwd();
const modulText = readFileSync(join(wurzel, "arena-engine/61-00-kern-buehne-raute.js"), "utf8");
const drawText = readFileSync(join(wurzel, "arena-engine/70-01-ui-effekte-zeit-livestand.js"), "utf8");

type Kamera = {
  T: number; ex: number; ey: number; mx: number; my: number; m: number[]; koerperHoch: number; karte: { breite: number; tiefe: number; art: Uint8Array; ton: Uint8Array };
  ans: { id: string };
};
type Kern = {
  kernAnsichtFuer: (d: string) => { id: string } | null;
  kernKarteFuer: (d: string, v: string) => { breite: number; tiefe: number; art: Uint8Array; ton: Uint8Array } | null;
  kernBuehneBereit: () => Kamera | null;
  kernProjekt: (kr: Kamera, gx: number, gy: number) => number[];
  kernPunkt: (kr: Kamera, x: number, y: number) => number[];
  kernKoerper: (kr: Kamera, x: number, y: number) => number[];
  kernTiefe: (kr: Kamera, x: number, y: number) => number;
  kernTiefeSortiert: (kr: Kamera, l: Array<{ x: number; y: number; down?: boolean }>) => Array<{ x: number; y: number; down?: boolean }>;
  kernKuerzel: (u: { n: string }) => string;
};

function lade(discName: string): Kern {
  const rumpf = `${modulText}\nreturn {kernAnsichtFuer,kernKarteFuer,kernBuehneBereit,kernProjekt,kernPunkt,kernKoerper,kernTiefe,kernTiefeSortiert,kernKuerzel};`;
  // Die Namen, die das Modul aus der Engine liest: Leinwand (W, H), Disziplin, Kulisse, Kachelbilder, Figurenzeichnung.
  const fabrik = new Function("W", "H", "disc", "kulisseAktiv", "aDa", "aBild", "blickAusWinkel", "zeichneSprite", "ctx", "jetztMs", "U", rumpf);
  return fabrik(1240, 470, discName, null, () => false, {}, () => 3, () => undefined, {}, () => 0, []) as Kern;
}

describe("Kern-Buehne B1: Umrechnung, Karte, Tiefe", () => {
  const tdm = lade("tdm");
  const kr = tdm.kernBuehneBereit()!;

  it("nur TDM bekommt die Raute; jede andere Disziplin bleibt in der alten Zeichnung", () => {
    expect(tdm.kernAnsichtFuer("tdm")?.id).toBe("raute");
    for (const d of ["mini-dm", "battlefield", "hockey", "tennis", "spurt", "gewichtheben"]) expect(tdm.kernAnsichtFuer(d)).toBeNull();
    expect(lade("mini-dm").kernBuehneBereit()).toBeNull();
    expect(lade("hockey").kernBuehneBereit()).toBeNull();
  });

  it("die Kachelkarte ist 28 x 18 Meter mit Heim- und Gastzone, Mittellinie und Anstosskreis", () => {
    const k = tdm.kernKarteFuer("tdm", "basis")!;
    expect([k.breite, k.tiefe]).toEqual([28, 18]);
    expect(k.art.length).toBe(28 * 18);
    const zaehle = (a: number) => k.art.filter((x) => x === a).length;
    expect(zaehle(1)).toBe(3 * 18); // Kacheln mit Mitte unter 3,4 Metern: x 0..3
    expect(zaehle(2)).toBe(3 * 18);
    expect(zaehle(3)).toBe(2 * 18); // Mittellinie: Kacheln x 13 und 14 (Mitte bei 13,5 bzw. 14,5, Abstand 0 bzw. 1 von 14)
    expect(zaehle(4)).toBeGreaterThan(10);
    expect(Math.max(...k.ton)).toBeLessThanOrEqual(3);
    // fester Ton: zweimal gebaut = gleiche Karte
    expect(Array.from(lade("tdm").kernKarteFuer("tdm", "basis")!.ton)).toEqual(Array.from(k.ton));
  });

  it("eine Umrechnung: Leinwandpunkt = Meterpunkt ueber dieselbe Funktion, Koerpermitte liegt 19 Punkte ueber dem Boden", () => {
    const p = tdm.kernPunkt(kr, 620, 235);
    const q = tdm.kernProjekt(kr, 620 * kr.mx, 235 * kr.my);
    expect(p[0]).toBeCloseTo(q[0], 9);
    expect(p[1]).toBeCloseTo(q[1], 9);
    const k = tdm.kernKoerper(kr, 620, 235);
    expect(k[0]).toBeCloseTo(p[0], 9);
    expect(k[1]).toBeCloseTo(p[1] - 19, 9);
    // Matrix fuer Zeichnungen in Leinwandpunkten stimmt mit der Funktion ueberein
    const [a, b, c, d, e, f] = kr.m;
    expect(a * 620 + c * 235 + e).toBeCloseTo(p[0], 6);
    expect(b * 620 + d * 235 + f).toBeCloseTo(p[1], 6);
  });

  it("Raute: Weltachsen laufen im Bild 2:1 nach rechts unten und links unten", () => {
    const o = tdm.kernProjekt(kr, 0, 0), x = tdm.kernProjekt(kr, 10, 0), y = tdm.kernProjekt(kr, 0, 10);
    expect((x[1] - o[1]) / (x[0] - o[0])).toBeCloseTo(0.5, 9);
    expect((y[1] - o[1]) / (y[0] - o[0])).toBeCloseTo(-0.5, 9);
  });

  it("der Innenbereich der Karte (2,4 m Abstand zum Rand) liegt in der Leinwand, die aeussersten Kacheln laufen aus dem Bild", () => {
    const ecken = [[2.4, 2.4], [25.6, 2.4], [2.4, 15.6], [25.6, 15.6]].map(([x, y]) => tdm.kernProjekt(kr, x, y));
    for (const [sx, sy] of ecken) { expect(sx).toBeGreaterThan(0); expect(sx).toBeLessThan(1240); expect(sy).toBeGreaterThan(40); expect(sy).toBeLessThan(470 - 40); }
    expect(kr.T).toBeGreaterThan(36);
  });

  it("Tiefensortierung: wer weiter hinten steht (kleineres Bild-y), kommt zuerst; Gefallene liegen unten; Gleichstand bleibt stabil", () => {
    const vorn = { x: 900, y: 400 }, hinten = { x: 100, y: 40 }, mitte = { x: 620, y: 235 };
    const gefallen = { x: 1000, y: 450, down: true };
    const gleichA = { x: 620, y: 235 };
    const r = tdm.kernTiefeSortiert(kr, [vorn, mitte, gleichA, hinten, gefallen]);
    expect(r[0]).toBe(gefallen);
    expect(r.indexOf(hinten)).toBeLessThan(r.indexOf(mitte));
    expect(r.indexOf(mitte)).toBeLessThan(r.indexOf(gleichA));
    expect(r.indexOf(mitte)).toBeLessThan(r.indexOf(vorn));
    // die Tiefe ist das Bild-y des Bodenpunkts
    expect(tdm.kernTiefe(kr, 620, 235)).toBeCloseTo(tdm.kernPunkt(kr, 620, 235)[1], 9);
  });

  it("Kuerzel: drei Buchstaben, Titel werden uebersprungen", () => {
    expect(tdm.kernKuerzel({ n: "Hulk" })).toBe("HUL");
    expect(tdm.kernKuerzel({ n: "King Arlen Morgolor" })).toBe("ARL");
    expect(tdm.kernKuerzel({ n: "Officer Jenny" })).toBe("JEN");
    expect(tdm.kernKuerzel({ n: "Krag'Zul" })).toBe("KRA");
    expect(tdm.kernKuerzel({ n: "Ra" })).toBe("RA");
  });
});

describe("Kern-Buehne B1: Vertraege des Moduls", () => {
  it("rechnet nichts: kein rr(), kein Math.random, keine Prozessvariable", () => {
    const code = modulText.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n");
    expect(code).not.toMatch(/\brr\(/);
    expect(code).not.toMatch(/Math\.random/);
    expect(code).not.toMatch(/process\.env/);
  });

  it("haengt kein neues Feld an Laeufer- oder Spielerobjekte (nur die schon vorhandene Geschwindigkeit, im finally zurueckgesetzt)", () => {
    const code = modulText.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n");
    const zuweisungen = [...code.matchAll(/\bu\.([a-zA-Z_]+)\s*=[^=]/g)].map((m) => m[1]);
    expect(new Set(zuweisungen)).toEqual(new Set(["vx", "vy"]));
    expect(code).toMatch(/finally\{[^}]*u\.vx=vx0;\s*u\.vy=vy0;/);
    expect(code).toContain("new WeakMap()");
  });

  it("draw() schaltet die Raute nur ueber kernBuehneBereit() und ruft sonst die alte Zeichnung", () => {
    expect(drawText).toContain("const kr=kernBuehneBereit();");
    expect(drawText).toContain("if(kr)kernBodenZeichnen(kr); else zeichneBoden();");
    expect(drawText).toContain("if(kr)kernFigurZeichnen(kr,u,x,y); else zeichneSprite(ctx,u,x,y);");
    expect(drawText).toMatch(/function draw\(\)\{\s*ctx\.clearRect\(0,0,W,H\);\s*kernAktuell=null;/);
  });
});
