import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { baueArenaFigurenTabelle, leseArenaFigurenEingaben } from "../scripts/baue-arena-figuren.mjs";

/**
 * LAUFRICHTUNG DER FIGUREN (Chris, 13.12.): im Iso-Zeitfahren schaut jede Figur dorthin, wohin sie auf dem Bildschirm laeuft,
 * in acht Richtungen, soweit ihre Figur Diagonal-Streifen hat. Reine Anzeige: der Fingerabdruck der Wertung bleibt gleich.
 * Die Tests halten fest, was die Aenderung ungefaehrlich macht und woran man sie wiedererkennt.
 */
const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const MOTOR = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");

function funktion(name: string): string {
  const start = MOTOR.indexOf(`function ${name}(`);
  expect(start, `${name} fehlt im Motor`).toBeGreaterThan(-1);
  const ende = MOTOR.indexOf("\n  }\n", start);
  return MOTOR.slice(start, ende);
}

describe("Zeitfahren Iso · Laufrichtung der Figuren", () => {
  it("die Figuren-Tabelle kennt die Diagonal-Streifen genau fuer Figuren, die sie haben (keine erfundenen Richtungen)", () => {
    const { index, spieler } = leseArenaFigurenEingaben();
    const tabelle = baueArenaFigurenTabelle(index, spieler) as Record<string, { s: string; r: string[]; a: Record<string, Record<string, [string, number]>> }>;
    let mitDiagonale = 0;
    for (const [name, f] of Object.entries(tabelle)) {
      const walk = f.a.walk || {};
      const hat = !!(walk["south-east"] || walk["north-east"]);
      const eintrag = (index as Record<string, { animationen: { kind: string; diagonalDirs?: string[] }[] }>)[f.s];
      const imIndex = eintrag.animationen.some((g) => g.kind === "walk" && (g.diagonalDirs || []).length > 0);
      expect(hat, `${name}: Diagonale in der Tabelle nur, wenn der Index sie fuehrt`).toBe(imIndex);
      if (hat) mitDiagonale++;
    }
    expect(mitDiagonale).toBeGreaterThan(0);
  });

  it("acht Sektoren mit eigener Hysterese, ohne die vier Sektoren der anderen Disziplinen anzufassen", () => {
    const f = funktion("blickAusWinkel8");
    expect(f).toContain("blickSektor(Math.atan2(ty,tx),k==null?null:k,8,BLICK8_HYSTERESE)");
    expect(f).toContain("BLICK_8_AUF_4[k]");
    expect(MOTOR).toContain("const BLICK_STUFEN=4;");
    expect(MOTOR).toContain("const blickMerk8=new WeakMap();");
  });

  it("Zeitfahren-Blick aus der Wegrichtung im Bild, ohne Zufall und ohne Schreibzugriff auf den Laeufer", () => {
    const f = funktion("zfIsoBlick");
    expect(f).toContain("zfIsoBild(");
    expect(f).toContain("blickAusWinkel8(u,dx,dy)");
    expect(f).not.toMatch(/\brr\(/);
    expect(f).not.toMatch(/Math\.random/);
    expect(f).not.toMatch(/\bu\.[A-Za-z_]+\s*(?:[+\-*/]?=)(?!=)/);
  });

  it("der Pixel-Pfad liest vizBlick8 nur und faellt ohne Diagonal-Streifen auf die vier Grundrichtungen zurueck", () => {
    const start = MOTOR.indexOf("function zeichnePixelFigur(");
    const ende = MOTOR.indexOf("\n  }\n", start);
    const f = MOTOR.slice(start, ende);
    expect(f).toContain("u.vizBlick8");
    expect(f).toContain("(diagName&&def[diagName])?diagName:null");
    expect(f).not.toMatch(/\bu\.vizBlick8\s*=(?!=)/);
  });

  it("nur die Iso-Wege setzen vizBlick8; alle anderen Zeichenwege bleiben bei ihrer Richtung", () => {
    const treffer = MOTOR.match(/[ ,{]vizBlick8:/g) || [];
    // vier erlaubte Stellen: die Laeufer (zfBlick) und die Geist-Figur der Zeitfahr-Anzeige (61-09, Blickfeld bl.k, #2251),
    // dazu die Grosse Staffel (84-03, eigene Figurenzeichnung mit eigenem Blickfeld, #2501); Takeshi (61-15) weist `u.vizBlick8=` zu und zaehlt hier nicht.
    // Vierte Stelle: Spurt Iso (65-03, 22.12.), die Bahn laeuft im Bild nach Suedosten, also fest Sektor 1.
    // Fuenfte Stelle: Gewichtheben Iso (46-15, 23.12.), Felder nur fuer die Dauer eines Zeichenaufrufs gesetzt (hbiMitFeldern).
    // Sechste und siebte (65-03, 23.12.): Hatz (dieselbe Suedost-Bahn) und HYROX-Halle (Sektor aus der Laufrichtung auf dem Rundkurs).
    // Achte Stelle: kleine Staffel Iso (65-06, 28.12.), eigener Iso-Weg mit Sektor aus der Laufrichtung.
    expect(treffer.length).toBe(8);
    expect(MOTOR).toContain("vizBlick:blick,vizBlick8:blick===1?4:");
    expect(MOTOR).toContain("vizBlick:3,vizBlick8:1,");
    expect(MOTOR).toContain("vizAniPhase:null,vizBlick8:-1,vizArt:null,vizArtProg:0");
    expect(MOTOR).toContain("vizBlick8:zfBlick?zfBlick.k:undefined");
    expect(MOTOR).toContain("vizBlick:bl.r4,vizBlick8:bl.k,vizAniPhase:fok.vizSchritt");
    expect(MOTOR).toContain("const zfBlick=zfIsoAn?zfIsoBlick(u,platz):null;");
    // Sicht-Waechter: Figuren mit Diagonalen melden den Sektor (10 + k), alle anderen die Grundrichtung
    expect(MOTOR).toContain("zfBlickGezeigt.set(u,(zfBlick&&figurHatDiagonale(u))?10+zfBlick.k:bahnBlickR)");
  });
});
