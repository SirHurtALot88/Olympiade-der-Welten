/**
 * PERSOENLICHKEIT UND BEZIEHUNGEN IM ZEITFAHREN (B3b, 15.12.; arena-engine/61-12 Abschnitt B3b, docs/design/beziehungen-b3b-zeitfahren-15-12.md):
 *  - ohne Beziehungen im Spiel aendert sich am Rennen NICHTS gegenueber der Hebel-Karte "leer";
 *  - Persoenlichkeitswort im Einblender (Angriff, Mitgehen, Abloesung);
 *  - mit Beziehungen: Faeden und Einblender der Art freund/rivale, die Zeile "Beziehung", der Posten bleibt bei hoechstens +-0,3;
 *  - die Anzeige rechnet nicht: dasselbe Rennen stumm und laut hat dieselben Laeuferpositionen;
 *  - Kontakt (Hebel qa) zwischen Rivalen: Faden und Einblender nur bei echter Naehe.
 */
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneSichtSeite } from "../scripts/lib/sicht-waechter-lauf.mjs";

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
type Einb = { t: number; art: string; id: string; kopf: string; titel: string; zeilen: Array<[string, string]> };
type Lauf = {
  bilder: Array<{ laeufer: Array<{ pos: number }> }>;
  einblender: Einb[];
  zaehler: { abloesungen: number };
  beziehung: { da: boolean; paare: Array<{ von: string; zu: string; wert: number; posten: number }>; zaehler: { faeden: number; einblender: number } | null; pers: Array<{ n: string; pers: string }> };
};
const SATZ = [
  { art: "feld", typ: "flach", gebiet: "frostpass", modus: "team" },
  { art: "zeitfahren", typ: "flach", gebiet: "wuestenpfad", modus: "team" },
  { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: "team" },
];
const PERS = /^(Draufgänger|Duellant|Schleicher|Beschützer|Bollwerk|Opportunist) /;

let seite: Awaited<ReturnType<typeof oeffneSichtSeite>>;
function fahre(saat: number, karte: unknown, laut: boolean, kontakt: string | null = "neu"): Lauf {
  const A = seite.arena();
  A.setDisc("time-trial"); A.kulisseQa("bergzeitfahren-alpen"); A.bahnKontakt("neu"); A.streckenAbschnitte(true); A.zeitfahrenRundfahrt(SATZ);
  A.beziehungenQa(karte);
  const s = JSON.parse(JSON.stringify(A.zfFeldLauf(saat, { welt: "frostpass", schritt: 6, laut, kontakt })));
  A.beziehungenQa(null); A.zeitfahrenRundfahrt(null); A.streckenAbschnitte(null); A.bahnKontakt(null);
  return s as Lauf;
}
const verlauf = (l: Lauf) => JSON.stringify(l.bilder.map((b) => b.laeufer.map((q) => q.pos)));
/** Dichte Karte: jeder haelt von jedem etwas (Freund 45, Rivale -45, Bund 70, Erzfeind -70 im Wechsel nach Namen), damit in einem Rennen sicher etwas davon wirkt. */
function dichteKarte(namen: string[]): Record<string, Record<string, number>> {
  const w = [45, -45, 70, -70];
  const k: Record<string, Record<string, number>> = {};
  namen.forEach((a, i) => namen.forEach((b, j) => { if (i !== j) (k[a] ??= {})[b] = w[(i + 2 * j) % 4]!; }));
  return k;
}

describe("Zeitfahren: Persoenlichkeit und Beziehungen (Node-Motor)", () => {
  beforeAll(async () => { seite = await oeffneSichtSeite(MOCKUPS); }, 120_000);
  afterAll(() => { seite?.schliessen(); });

  it("ohne Beziehungen: Karte null, leere Karte und {aus:true} fahren dasselbe Rennen; kein Faden, kein Beziehungs-Einblender", () => {
    const a = fahre(7, null, true), b = fahre(7, { karte: {} }, true), c = fahre(7, { aus: true }, true);
    expect(verlauf(b)).toBe(verlauf(a));
    expect(verlauf(c)).toBe(verlauf(a));
    expect(a.beziehung.da).toBe(false);
    expect(a.einblender.filter((e) => e.art === "freund" || e.art === "rivale")).toEqual([]);
  }, 120_000);

  it("Persoenlichkeit lesbar: Angriff, Mitgehen und Abloesung nennen sie im Titel", () => {
    const a = fahre(7, null, true);
    const mit = a.einblender.filter((e) => ["Angriff", "Mitgegangen", "Nachjagen", "Ablösung"].includes(e.kopf));
    expect(mit.length).toBeGreaterThan(2);
    for (const e of mit) expect(e.titel, `${e.kopf}: ${e.titel}`).toMatch(PERS);
    expect(a.einblender.some((e) => e.kopf === "Ablösung")).toBe(true);
  }, 120_000);

  it("mit Beziehungen: Zeile Beziehung im Einblender, Posten zwischen 0,1 und 0,3, Faeden da; das Rennen aendert sich leicht, die Anzeige rechnet nicht", () => {
    const ohne = fahre(7, null, false);
    const namen = ohne.beziehung.pers.map((p) => p.n);
    const karte = dichteKarte(namen);
    const laut = fahre(7, { karte }, true), still = fahre(7, { karte }, false);
    expect(verlauf(laut), "Anzeige (laut) gegen stumm: dieselben Positionen").toBe(verlauf(still));
    expect(laut.beziehung.da).toBe(true);
    for (const p of laut.beziehung.paare) {
      expect(Math.abs(p.posten), `${p.von}->${p.zu}`).toBeGreaterThanOrEqual(0.1 - 1e-9);
      expect(Math.abs(p.posten), `${p.von}->${p.zu}`).toBeLessThanOrEqual(0.3 + 1e-9);
    }
    const mitZeile = laut.einblender.filter((e) => e.zeilen.some((z) => z[0] === "Beziehung"));
    expect(mitZeile.length, "Einblender mit der Zeile Beziehung").toBeGreaterThan(0);
    expect((laut.beziehung.zaehler?.faeden ?? 0), "Faeden").toBeGreaterThan(0);
    expect(verlauf(laut), "die Beziehungen wirken leicht (Verlauf nicht mehr derselbe)").not.toBe(verlauf(ohne));
  }, 240_000);

  it("Kontakt (Hebel qa) zwischen Freunden und Rivalen: eigener Einblender der Art freund/rivale, Abstand in der Zeile hoechstens 2,0 m", () => {
    const ohne = fahre(11, null, false, "qa");
    const karte = dichteKarte(ohne.beziehung.pers.map((p) => p.n));
    const laut = fahre(11, { karte }, true, "qa");
    const bz = laut.einblender.filter((e) => e.art === "freund" || e.art === "rivale");
    expect(bz.length, "Beziehungs-Einblender bei Kontakt").toBeGreaterThan(0);
    for (const e of bz) {
      const m = e.zeilen.find((z) => z[0] === "Abstand");
      if (m) expect(parseFloat(m[1].replace(",", ".")), `${e.titel}: ${m[1]}`).toBeLessThanOrEqual(2.0);
      expect(e.zeilen.some((z) => z[0] === "Typ" && z[1].length > 0)).toBe(true);
    }
  }, 240_000);
});
