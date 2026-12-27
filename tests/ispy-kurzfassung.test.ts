import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * I-Spy-Kurzfassung (docs/design/ispy-kurzfassung-27-12.md): Regie (arena-engine/46-16) und Gespraech (70-05) sind reine Funktionen und werden
 * aus dem Modultext geloest; hier gegen kleine erfundene Mitschnitte.
 */
type Person = { id: number; n: string; seite: number };
type Ereignis = { typ: string; rel: number; a: Person | null; b: Person | null };
type Szene = { nr: number; art: string; von: number; bis: number; dauer: number; weit: boolean; fokus: { ab: number; bis: number; ids: number[] }[]; ereignisse: Ereignis[] };
type Drehbuch = { dauer: number; voll: number; dehnung: number; szenen: Szene[] };
type Zeile = { szene: number; text: string; rel: number; anlass: string; art: string };

const modul = (f: string, a: string, b: string) => {
  const q = readFileSync(path.resolve(__dirname, "..", "arena-engine", f), "utf8");
  return q.slice(q.indexOf(a), q.indexOf(b));
};
const CODE = [
  modul("46-16-ispy-kurzfassung-regie.js", "// KI-REIN-ANFANG", "// KI-REIN-ENDE"),
  modul("70-04-gespraech-kern.js", "// GK-REIN-ANFANG", "// GK-REIN-ENDE"),
  modul("70-05-ispy-gespraech.js", "// KIG-REIN-ANFANG", "// KIG-REIN-ENDE"),
].join("\n");
const { kfiDrehbuch, kiGespraech } = new Function(`${CODE}; return { kfiDrehbuch, kiGespraech };`)() as {
  kfiDrehbuch: (m: unknown) => Drehbuch | null;
  kiGespraech: (d: Drehbuch, m: unknown, welt?: unknown) => { wette: string | null; zeilen: Zeile[] };
};

const Z = 3;
const NAMEN = ["Ava", "Bo", "Cem", "Dana", "Eli", "Fay", "Gus", "Hana", "Ivo", "Juna", "Kai", "Lio"];

/** k Sucher je Seite, reihum je Zug ein Ergebnis; `zuege` Zuege je Figur in zwei Hallen, Takt in Sim-s. */
function mk(k: number, zuege = 44) {
  const laeufer = Array.from({ length: 2 * k }, (_, id) => ({ id, n: NAMEN[id], seite: id % 2, eig: 80 - id, summe: 0 }));
  const takt = 0.156 * 2 * k;
  const alle: Record<string, unknown>[] = [], enth: Record<string, unknown>[] = [], stoss: Record<string, unknown>[] = [];
  const seiten = [0, 0];
  for (let d = 0; d < zuege; d += 1) {
    for (const u of laeufer) {
      const start = d * takt + u.id * 0.156, erg = start + takt * 0.6;
      const stufe = 1 + ((d + u.id * 2) % 3), erfolg = (d * 7 + u.id) % 3 !== 0, punkte = erfolg ? stufe * 10 : 2;
      alle.push({ id: u.id, d, start, erg, idx: d % 12, fach: { x: 100, y: 100 }, punkte, stufe, erfolg, typ: "logik", reaktion: false });
      seiten[u.seite] += punkte;
      u.summe += punkte;
      enth.push({ t: erg, id: u.id, d, seiten: [...seiten] });
      if (d % 9 === 4 && u.id % 2 === 0) stoss.push({ t: erg, a: u.id, b: u.id + 1, d, ausgang: d % 2 ? "treffer" : "ausgewichen" });
    }
  }
  enth.sort((a, b) => (a.t as number) - (b.t as number));
  const stand = seiten;
  return {
    k, dehnung: Z, ende: (enth[enth.length - 1] as { t: number }).t, zuege: alle, enth, stoss, laeufer,
    teams: ["Rot", "Blau"], stand, sieger: stand[0] > stand[1] ? 0 : stand[1] > stand[0] ? 1 : null, hallen: 2, zuegeJeHalle: zuege / 2,
  };
}

describe("I-Spy-Kurzfassung: Drehbuch", () => {
  for (const k of [2, 4, 6]) {
    it(`bleibt bei ${k} Spielern kurz und in Reihenfolge`, () => {
      const ms = mk(k), d = kfiDrehbuch(ms)!;
      expect(d).not.toBeNull();
      expect(d.dauer).toBeLessThanOrEqual(180);
      expect(d.dauer).toBeLessThanOrEqual(d.voll * 0.8);
      for (let i = 1; i < d.szenen.length; i += 1) expect(d.szenen[i].von).toBeGreaterThanOrEqual(d.szenen[i - 1].bis - 1e-6);
      for (const s of d.szenen) expect(s.dauer).toBeGreaterThanOrEqual(8);
      expect(d.szenen[0].art).toBe("auftakt");
      expect(d.szenen[d.szenen.length - 1].art).toBe("finale");
      expect(d.szenen[d.szenen.length - 1].bis).toBeCloseTo(ms.ende, 2);
    });
  }

  it("ist bei gleichem Spiel gleich", () => {
    expect(kfiDrehbuch(mk(6))).toEqual(kfiDrehbuch(mk(6)));
  });

  it("schneidet ein zu kurzes Spiel nicht", () => {
    expect(kfiDrehbuch(mk(2, 6))).toBeNull();
  });
});

describe("I-Spy-Kurzfassung: Gespraech", () => {
  for (const k of [2, 6]) {
    it(`nennt bei ${k} Spielern nur, was im Bild ist, und nimmt nichts vorweg`, () => {
      const ms = mk(k), d = kfiDrehbuch(ms)!;
      const { zeilen } = kiGespraech(d, ms);
      expect(zeilen.length).toBeGreaterThan(d.szenen.length);
      const letzte = d.szenen[d.szenen.length - 1];
      for (const z of zeilen) {
        const sz = d.szenen.find((s) => s.nr === z.szene)!;
        expect(z.text.split(/\s+/).length).toBeLessThanOrEqual(13);
        // Keine Punktezahlen waehrend des Spiels (nur der Endstand, der zaehlt nicht mehr weiter)
        if (z.anlass === "bild" && z.art !== "sieg" && z.art !== "remis") expect(z.text).not.toMatch(/\d/);
        if (z.anlass === "bild" && !sz.weit && sz.fokus.length) {
          const f = sz.fokus.find((x) => z.rel >= x.ab && z.rel < x.bis) ?? sz.fokus.find((x) => x.ab > z.rel) ?? sz.fokus[sz.fokus.length - 1];
          const genannt = ms.laeufer.filter((u) => new RegExp(`\\b${u.n}\\b`).test(z.text));
          // ganze Halle (leerer Fokus) oder die genannte Figur ist im Ausschnitt
          if (f.ids.length && genannt.length) expect(genannt.some((u) => f.ids.includes(u.id))).toBe(true);
        }
        if (/Sieg|gewinnt|Unentschieden/.test(z.text) && z.anlass === "bild") {
          expect(z.szene).toBe(letzte.nr);
          expect(z.rel).toBeGreaterThanOrEqual(letzte.dauer - 0.5);
        }
      }
    });
  }
});
