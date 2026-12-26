import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Gespraech von Gorrak und Vex in der Climbing-Kurzfassung (docs/design/climbing-kurzfassung-26-12.md Abschnitt 3, arena-engine/70-03).
 * Die Auswahl ist eine reine Funktion des Drehbuchs; hier laeuft sie gegen erfundene Drehbuecher mit vielen Kennungen und Szenenfolgen.
 */
type Zeile = { szene: number; sprecher: "gorrak" | "vex"; text: string; rel: number; dauer: number };
type Wette = Record<string, unknown> & { name: string; faden: string[][] };
const QUELLE = readFileSync(path.resolve(__dirname, "..", "arena-engine", "70-03-climbing-gespraech.js"), "utf8");
const REIN = QUELLE.slice(QUELLE.indexOf("// KG-REIN-ANFANG"), QUELLE.indexOf("// KG-REIN-ENDE"));
const { kfGespraech, KG_WETTEN, KG_EREIGNIS } = new Function(`${REIN}; return { kfGespraech, KG_WETTEN, KG_EREIGNIS };`)() as {
  kfGespraech: (d: unknown) => { wette: string | null; zeilen: Zeile[] };
  KG_WETTEN: Wette[];
  KG_EREIGNIS: Record<string, Record<string, string[][]>>;
};

const FAV = { id: 1, n: "Grimbolt Ironscar", seite: 0 }, GEG = { id: 2, n: "Madness Rider", seite: 1 }, DRITTE = { id: 3, n: "King Arlen Morgolor", seite: 1 };
type Sz = Record<string, unknown> & { nr: number; dauer: number };
const szene = (art: string, dauer: number, aktionRel: number, x: Record<string, unknown> = {}): Omit<Sz, "nr"> => ({
  art, dauer, aktionRel, ereignis: null, akteur: FAV, ziel: null, hauptVorher: 1, hauptNachher: 1, standVorher: [1, 1], standNachher: [2, 0], ansturm: 0, ...x,
});
const ereignis = (typ: string, akteur = DRITTE, ziel: typeof FAV | null = null, x = {}) =>
  szene("kuer", 11, 4.5, { ereignis: { typ, t: 1, id: akteur.id, m: ziel ? ziel.id : -1 }, akteur, ziel, ...x });
function drehbuch(kennung: string, sieger: number, mitte: Omit<Sz, "nr">[] = [ereignis("sturz"), ereignis("sturz", GEG), ereignis("duell", GEG, FAV, { hauptNachher: -1 })]) {
  const s = [szene("vorstellung", 16, 0), ...mitte, szene("glocke", 16, 8, { akteur: DRITTE }), szene("finale", 24.5, 12), ereignis("wackel"),
    szene("entscheidung", 14.5, 8, { ansturm: 4 }), szene("schluss", 8, 8, { akteur: DRITTE })].map((x, i) => ({ ...x, nr: i + 1 })) as Sz[];
  return { kennung, haupt: { favorit: FAV, gegner: GEG, entscheid: { nr: mitte.length + 3, sieger } }, szenen: s };
}
const alleTexte = () => {
  const aus: string[] = [];
  const geh = (x: unknown): void => { if (typeof x === "string") { if (/^[GV]:/.test(x)) aus.push(x.slice(2)); } else if (x && typeof x === "object") Object.values(x).forEach(geh); };
  geh(KG_WETTEN); geh(KG_EREIGNIS);
  return aus;
};
const kennungen = Array.from({ length: 40 }, (_, i) => (i * 104729 + 17).toString(16).padStart(8, "0"));

describe("Gespraech der Climbing-Kurzfassung", () => {
  it("haelt Szenen ein: keine Ueberschneidung, nichts vom Schnitt abgeschnitten, in jeder Szene Rede und Antwort", () => {
    for (const k of kennungen) for (const sieger of [1, -1]) {
      const d = drehbuch(k, sieger), g = kfGespraech(d);
      for (const s of d.szenen) {
        const Z = g.zeilen.filter((z) => z.szene === s.nr);
        expect(new Set(Z.map((z) => z.sprecher)).size, `Szene ${s.nr}`).toBe(2);
        Z.forEach((z, i) => { if (i) expect(z.rel).toBeGreaterThanOrEqual(Z[i - 1].rel + Z[i - 1].dauer + 0.2); });
        const letzte = Z[Z.length - 1];
        expect(letzte.rel + letzte.dauer).toBeLessThanOrEqual(s.dauer + (s === d.szenen[d.szenen.length - 1] ? 3.4 : 0));
      }
    }
  });
  it("Wette am Anfang, Rueckgriff beim Fuehrungswechsel, Aufloesung passend zum Ausgang", () => {
    const wetten = new Set<string>();
    for (const k of kennungen) for (const sieger of [1, -1]) {
      const d = drehbuch(k, sieger), g = kfGespraech(d), W = KG_WETTEN.find((w) => w.name === g.wette)!;
      wetten.add(W.name);
      const texte = (nr: number) => g.zeilen.filter((z) => z.szene === nr).map((z) => z.text);
      const einsatz = (W.vorstellung as string[]).find((t) => /verliert|Verlierer/.test(t))!.slice(2);
      expect(texte(1)).toContain(einsatz);
      expect(texte(4)).toContain((W.vorn_v as string[])[0].slice(2).replace("{g}", GEG.n));
      const L = (sieger === 1 ? W.loesung_g : W.loesung_v) as string[];
      expect(texte(6).join(" ")).toContain(L[0].slice(2).replace("{f}", FAV.n).replace("{g}", GEG.n));
      const falsch = (sieger === 1 ? W.loesung_v : W.loesung_g) as string[];
      expect(g.zeilen.some((z) => z.text === falsch[1].slice(2))).toBe(false);
    }
    expect(wetten.size).toBe(KG_WETTEN.length);
  });
  it("sagt nichts zweimal und ist bei gleicher Eingabe gleich", () => {
    const viele = ["sturz", "sturz", "sturz", "sturz", "rangel", "wackel", "lippe", "fehlgriff", "umplan", "zieht", "schiebt", "ueberholt"].map((t) => ereignis(t));
    for (const k of kennungen) {
      const a = kfGespraech(drehbuch(k, 1, viele)), T = a.zeilen.map((z) => z.text);
      expect(new Set(T).size).toBe(T.length);
      expect(kfGespraech(drehbuch(k, 1, viele))).toEqual(a);
    }
  });
  it("verraet vor dem Finale nicht, wer die Wette gewinnt", () => {
    for (const k of kennungen) {
      const vor = (s: number) => kfGespraech(drehbuch(k, s)).zeilen.filter((z) => z.szene < 6);
      expect(vor(1)).toEqual(vor(-1));
    }
  });
  it("Texte: kurz, keine offenen Platzhalter, jede Pointe einmal, Name nur als eigener Ruf", () => {
    const T = alleTexte();
    expect(T.length).toBeGreaterThan(180);
    expect(new Set(T).size).toBe(T.length);
    for (const t of T) {
      expect(t.split(/\s+/).length, t).toBeLessThanOrEqual(9);
      expect(t.replace(/\{[fgab]\}[!.]/g, ""), t).not.toMatch(/[{}]/);
    }
    for (const k of kennungen.slice(0, 4)) expect(kfGespraech(drehbuch(k, 1)).zeilen.some((z) => /[{}]/.test(z.text))).toBe(false);
  });
});
