import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

import { describe, expect, it } from "vitest";

/**
 * Gespraech von Gorrak und Vex (docs/regeln/kommentar-gespraech.md): Kern-Planer (arena-engine/70-04) und Climbing-Blatt (70-03).
 * Beide sind reine Funktionen und werden aus dem Modultext geloest; hier gegen die echten Mitschnitte der Fixture (Drehbuch aus 65-06)
 * und gegen eine erfundene zweite Disziplin, die nur den Kern benutzt.
 */
type Zeile = { szene: number; sprecher: "gorrak" | "vex"; text: string; rel: number; dauer: number; anlass: string; art: string; quelle: string };
type Person = { id: number; n: string; seite: number };
type Moment = { art: string; rel?: number; von?: number; bis?: number; a?: Person; b?: Person; team?: number; w?: Record<string, unknown>; gewicht: number; rolle?: string; quelle: string; pech?: unknown; glueck?: unknown };
type Fakt = { art: string; seite: 0 | 1 | null; spieler: string | null; gewicht: number; w: Record<string, string | number | boolean>; quelle: string };
type Mitschnitt = {
  k: number; modus: string; dehnung: number; ende: number;
  proben: { t: number; l: Record<string, number[]> }[];
  ereignisse: { t: number; typ: string; id: number; m: number }[];
  laeufer: { id: number; n: string; seite: number }[];
};
type Drehbuch = { kennung: string; haupt: { favorit: Person; gegner: Person; entscheid: { nr: number; sieger: number } }; szenen: { nr: number; art: string; von: number; bis: number; dauer: number }[] };

const modul = (f: string, a: string, b: string) => {
  const q = readFileSync(path.resolve(__dirname, "..", "arena-engine", f), "utf8");
  return q.slice(q.indexOf(a), q.indexOf(b));
};
const KERN = modul("70-04-gespraech-kern.js", "// GK-REIN-ANFANG", "// GK-REIN-ENDE");
const CODE = [
  modul("65-06-climbing-kurzfassung-regie.js", "// KF-REIN-ANFANG", "// KF-REIN-ENDE"),
  KERN,
  modul("70-03-climbing-gespraech.js", "// KG-REIN-ANFANG", "// KG-REIN-ENDE"),
].join("\n");
const { kfDrehbuch, kfGespraech, GK_WELT, GK_STAND, GK_WETTEN, KG_BILD } = new Function(`${CODE}; return { kfDrehbuch, kfGespraech, GK_WELT, GK_STAND, GK_WETTEN, KG_BILD };`)() as {
  kfDrehbuch: (m: Mitschnitt) => Drehbuch;
  kfGespraech: (d: Drehbuch, m: Mitschnitt, welt?: unknown) => { wette: string | null; zeilen: Zeile[] };
  GK_WELT: unknown; GK_STAND: unknown; GK_WETTEN: unknown; KG_BILD: unknown;
};
// Der Kern allein: er darf ohne die Climbing-Module laufen.
const { gkPlane } = new Function(`${KERN}; return { gkPlane };`)() as { gkPlane: (e: unknown) => { wette: string; zeilen: Zeile[] } };

const ECHT = JSON.parse(gunzipSync(readFileSync(path.resolve(__dirname, "fixtures", "climbing-kurzfassung-mitschnitte.json.gz"))).toString("utf8")) as Mitschnitt[];
const TEAMS = ["Pitch Invaders", "Vigilante Wranglers"];

/** Erfundene Weltfakten fuer alle Teilnehmer: jede Art kommt vor. */
function fakten(ms: Mitschnitt): Fakt[] {
  const aus: Fakt[] = [];
  const f = (art: string, seite: 0 | 1 | null, spieler: string | null, gewicht: number, w: Fakt["w"] = {}) => aus.push({ art, seite, spieler, gewicht, w, quelle: `${art} ${spieler ?? seite}` });
  f("sieglos", 0, null, 7, { n: "acht" });
  f("spitze_nah", 1, null, 8, { rang: "zwei", punkte: "ein Punkt", fehlt: "Es fehlt noch ein Punkt" });
  f("disziplin_sieglos", 1, null, 7, { n: "zwei" });
  f("mvp_spitze", null, null, 5, { m: "Varrus", m2: "Crowthar", abstand: "0,6" });
  const personen: [string, number, Fakt["w"]][] = [
    ["steigerung", 7, { p1: "82", p2: "17" }], ["schwach_zuletzt", 6, { p: "156", feld: "240" }], ["form", 6, {}], ["erstes_mal", 3, {}], ["debuet", 7, { abloesefrei: true }],
  ];
  ms.laeufer.forEach((u, i) => {
    const [art, gewicht, w] = personen[i % personen.length]!;
    f(art, u.seite as 0 | 1, u.n, gewicht, w);
  });
  return aus;
}
const WELT = (ms: Mitschnitt, mit = true) => ({ fakten: mit ? fakten(ms) : [], siegPunkte: 3, teams: TEAMS });
const nachlauf = (d: Drehbuch, nr: number) => (nr === d.szenen[d.szenen.length - 1]!.nr ? 3.1 : 0);
const ohneNamen = (t: string, namen: string[]) => namen.reduce((s, n) => s.split(n).join(""), t);
const woerter = (t: string) => t.split(/\s+/).filter((w) => /[\wäöüÄÖÜß]/.test(w)).length;

function pruefeFilm(zeilen: Zeile[], szenen: { nr: number; dauer: number }[], nach: (nr: number) => number, namen: string[]) {
  const texte = zeilen.map((z) => z.text);
  expect(new Set(texte).size, "kein Text doppelt").toBe(texte.length);
  for (const z of zeilen) {
    expect(z.anlass, z.text).toMatch(/^(bild|stand|welt|wette|bild\+welt)$/);
    expect(z.quelle, z.text).toBeTruthy();
    expect(z.text).not.toMatch(/[{}]|undefined|NaN/);
    expect(woerter(ohneNamen(z.text, namen)), z.text).toBeLessThanOrEqual(9);
  }
  for (const s of szenen) {
    const Z = zeilen.filter((z) => z.szene === s.nr);
    Z.forEach((z, i) => {
      expect(z.rel).toBeGreaterThanOrEqual(0.6 - 1e-9);
      expect(z.rel + z.dauer, `Szene ${s.nr}: ${z.text}`).toBeLessThanOrEqual(s.dauer + nach(s.nr) + 1e-6);
      if (i) expect(z.rel, `Szene ${s.nr} ueberlappt: ${z.text}`).toBeGreaterThanOrEqual(Z[i - 1]!.rel + Z[i - 1]!.dauer + 0.25 - 0.011);
    });
  }
}

describe("Gespraech der Climbing-Kurzfassung (echte Mitschnitte)", () => {
  const filme = ECHT.map((ms) => ({ ms, d: kfDrehbuch(ms) }));

  it("keine Ueberlappung, nichts ueber den Schnitt, jede Zeile mit Anlass und Quelle, kurz und ohne Platzhalter", () => {
    for (const { ms, d } of filme) {
      const { zeilen } = kfGespraech(d, ms, WELT(ms));
      expect(zeilen.length).toBeGreaterThan(8);
      pruefeFilm(zeilen, d.szenen, (nr) => nachlauf(d, nr), [...ms.laeufer.map((u) => u.n), ...TEAMS, "Varrus", "Crowthar"]);
    }
  });

  it("Wette beim Einsatz, bei der Aufloesung und am Schluss; ohne Weltfakten lauffaehig", () => {
    for (const { ms, d } of filme) {
      for (const mit of [true, false]) {
        const { zeilen, wette } = kfGespraech(d, ms, WELT(ms, mit));
        expect(wette).toBeTruthy();
        const arten = (nr: number) => zeilen.filter((z) => z.szene === nr).map((z) => z.art);
        expect(arten(d.szenen[0]!.nr)).toContain("auftakt");
        expect(arten(d.haupt.entscheid.nr).some((a) => a.startsWith("loesung_"))).toBe(true);
        expect(arten(d.szenen[d.szenen.length - 1]!.nr).some((a) => a.startsWith("schluss_"))).toBe(true);
        if (!mit) expect(zeilen.every((z) => z.anlass !== "welt")).toBe(true);
      }
    }
  });

  it("hoechstens ein Weltfakt je Szene (im Auftakt zwei), jeder Fakt einmal, je Person hoechstens zwei", () => {
    for (const { ms, d } of filme) {
      const { zeilen } = kfGespraech(d, ms, WELT(ms));
      const welt = zeilen.filter((z) => z.anlass === "welt");
      for (const [i, s] of d.szenen.entries()) expect(new Set(welt.filter((z) => z.szene === s.nr).map((z) => z.quelle)).size).toBeLessThanOrEqual(i ? 1 : 2);
      for (const quelle of new Set(welt.map((z) => z.quelle))) expect(new Set(welt.filter((z) => z.quelle === quelle).map((z) => z.szene)).size).toBe(1);
      for (const u of ms.laeufer) expect(new Set(welt.filter((z) => z.quelle.endsWith(u.n)).map((z) => z.quelle)).size).toBeLessThanOrEqual(2);
    }
  });

  it("ein Sturz wird 0,2 bis 1,6 s danach angesprochen, nie davor", () => {
    let n = 0;
    for (const { ms, d } of filme) {
      const { zeilen } = kfGespraech(d, ms, WELT(ms));
      zeilen.forEach((z, i) => {
        if (!z.art.startsWith("sturz") || (i && zeilen[i - 1]!.art === z.art && zeilen[i - 1]!.szene === z.szene)) return;
        const s = d.szenen.find((x) => x.nr === z.szene)!;
        const u = ms.laeufer.find((x) => z.text.includes(x.n));
        if (!u) return;
        const abstand = ms.ereignisse.filter((e) => e.typ === "sturz" && e.id === u.id).map((e) => z.rel - (e.t - s.von) * ms.dehnung);
        expect(abstand.some((a) => a >= 0.19 && a <= 1.61), z.text).toBe(true);
        n += 1;
      });
    }
    expect(n).toBeGreaterThan(3);
  });

  it("verraet nichts: andere Zukunft im Mitschnitt aendert fruehere Zeilen nicht; der Ausgang der Wette steht vorher nicht fest", () => {
    for (const { ms, d } of filme) {
      const voll = kfGespraech(d, ms, WELT(ms)).zeilen;
      for (const s of d.szenen.slice(1, -1)) {
        const zukunft = JSON.parse(JSON.stringify(ms)) as Mitschnitt;
        zukunft.ereignisse = zukunft.ereignisse.filter((e) => e.t <= s.bis + 1e-6);
        for (const p of zukunft.proben) if (p.t > s.bis + 1e-6) for (const l of Object.values(p.l)) { l[4] = 400; l[5] = 500; }
        const bis = (L: Zeile[]) => L.filter((z) => z.szene <= s.nr && z.szene < d.haupt.entscheid.nr);
        expect(bis(kfGespraech(d, zukunft, WELT(ms)).zeilen), `bis Szene ${s.nr}`).toEqual(bis(voll));
      }
      const andersrum = { ...d, haupt: { ...d.haupt, entscheid: { ...d.haupt.entscheid, sieger: -d.haupt.entscheid.sieger } } };
      const vor = (L: Zeile[]) => L.filter((z) => z.szene < d.haupt.entscheid.nr);
      expect(vor(kfGespraech(andersrum, ms, WELT(ms)).zeilen)).toEqual(vor(voll));
    }
  });

  it("gleiche Eingabe, gleiche Zeilen", () => {
    for (const { ms, d } of filme) expect(kfGespraech(d, ms, WELT(ms))).toEqual(kfGespraech(d, ms, WELT(ms)));
  });
});

describe("Kern-Planer mit einer erfundenen zweiten Disziplin", () => {
  const ALF: Person = { id: 1, n: "Alf", seite: 0 };
  const BEA: Person = { id: 2, n: "Bea", seite: 1 };
  const bild = {
    patzer: [{ z: ["G:{a}! Der Wurf ging daneben!", "V:Das war teuer."] }],
    treffer: [{ z: ["V:{a}! Genau in die Mitte.", "G:Was für ein Wurf!"] }],
    lage: [{ z: ["V:Alle Scheiben hängen noch."] }],
  };
  const wurf = (art: string, rel: number, a: Person, extra: Partial<Moment> = {}): Moment => ({ art, rel, a, gewicht: 60, quelle: `${art} ${a.n}`, ...extra });
  const eingabe = () => ({
    szenen: [
      { nr: 1, art: "auftakt", dauer: 16, momente: [] as Moment[] },
      { nr: 2, art: "mitte", dauer: 20, momente: [wurf("patzer", 4, ALF, { pech: ALF }), wurf("treffer", 12, BEA, { glueck: BEA }), { art: "lage", von: 0, bis: 20, gewicht: 2, quelle: "Bild" } as Moment] },
      { nr: 3, art: "mitte", dauer: 16, momente: [{ art: "loesung", rel: 6, rolle: "v", a: BEA, gewicht: 100, quelle: "Ziel Bea", glueck: BEA } as Moment] },
      { nr: 4, art: "schluss", dauer: 8, nachlauf: 3.1, momente: [] as Moment[] },
    ],
    wette: { f: ALF, g: BEA },
    weltfakten: [
      { art: "sieglos", seite: 0, spieler: null, gewicht: 7, w: { n: "drei" }, quelle: "sieglos 0" },
      { art: "form", seite: 0, spieler: "Alf", gewicht: 6, w: {}, quelle: "form Alf" },
      { art: "keller", seite: 1, spieler: null, gewicht: 4, w: { rang: "neun" }, quelle: "keller 1" },
    ],
    teams: ["Rot", "Blau"],
    worte: { beim: "Beim Werfen", ziel: "Gong" },
    bild,
    saat: 7,
    punkte: 2,
  });

  it("weiss nichts vom Klettern: eigene Saetze, keine Kletterwoerter, Regeln eingehalten", () => {
    const { zeilen } = gkPlane(eingabe());
    pruefeFilm(zeilen, eingabe().szenen, (nr) => (nr === 4 ? 3.1 : 0), ["Alf", "Bea", "Rot", "Blau"]);
    expect(zeilen.map((z) => z.text).join(" ")).not.toMatch(/Klettern|Buzzer|Wand|Dach/);
    expect(zeilen.map((z) => z.art)).toEqual(expect.arrayContaining(["auftakt", "patzer", "treffer", "loesung_v", "schluss_v"]));
  });

  it("Ereignisse kommen 0,2 bis 1,6 s danach; nach der Panne kein Lob fuer dieselbe Person", () => {
    const { zeilen } = gkPlane(eingabe());
    for (const [art, rel, nr] of [["patzer", 4, 2], ["treffer", 12, 2], ["loesung_v", 6, 3]] as const) {
      const erste = zeilen.find((z) => z.szene === nr && z.art === art)!;
      expect(erste.rel - rel).toBeGreaterThanOrEqual(0.19);
      expect(erste.rel - rel).toBeLessThanOrEqual(1.61);
    }
    expect(zeilen.filter((z) => z.szene === 2 && z.art === "form" && z.rel > 4)).toEqual([]);
  });

  it("Personenfakt nur, wenn die Person im Bild ist", () => {
    const e = eingabe();
    const unsichtbar = gkPlane({ ...e, szenen: e.szenen.map((s) => ({ ...s, sichtbar: (n: string) => n !== "Alf" })) });
    expect(unsichtbar.zeilen.filter((z) => z.art === "form")).toEqual([]);
  });

  it("deterministisch", () => expect(gkPlane(eingabe())).toEqual(gkPlane(eingabe())));
});

describe("Satzbibliothek", () => {
  const texte: string[] = [];
  const geh = (x: unknown): void => {
    if (typeof x === "string") { if (/^[GV]:/.test(x)) texte.push(x.slice(2)); }
    else if (x && typeof x === "object") Object.values(x).forEach(geh);
  };
  [GK_WELT, GK_STAND, GK_WETTEN, KG_BILD].forEach(geh);
  it("kurz (ohne Namen hoechstens neun Woerter), Namen nur als eigener Ruf am Satzrand", () => {
    expect(texte.length).toBeGreaterThan(150);
    for (const t of texte) {
      expect(woerter(t.replace(/\{(a|b|f|g|t|m|m2)\}/g, "")), t).toBeLessThanOrEqual(9);
      expect(t.replace(/\{[abfgt]\}[!.]/g, ""), t).not.toMatch(/\{[abfgt]\}/);
    }
  });
});
