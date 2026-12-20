/**
 * Wächter für den Rechen-Kern des Takeshi-Hindernis-Pools (Iso-Bau Scheibe 3a, 18.12.): `arena-engine/63-11-takeshi-mechanik.js`.
 * Reine Rechnung, noch nicht ans Chassis und nicht an die Anzeige gekoppelt (der Stempel `takeshiPool` kommt später). Geprüft wird die Kernfunktion
 * `tkPoolRennen` ohne Motor und Browser (Module als Text geladen, wie `takeshi-iso-stationsfolge.test.ts`), dazu der Adapter und die Sonden im Node-Motor:
 *  - alle Läufer erreichen das Ziel (kein Ausscheiden), Versuche je Station 1 bis 11, Buchhaltung geht auf, Plätze je Welle ohne Lücken;
 *  - Determinismus aus der Saat, 2 bis 20 Teams, 2 bis 6 Slots, keine Teamzahl und keine Team-ID hart eingebaut;
 *  - Brücke ohne Wegwechsel, Räuberleiter nur mit Helfer zur selben Zeit (Helferpunkt), Seil nie von zwei zugleich;
 *  - Kanone nie zweimal dieselbe Figur in Folge und nur in der zweiten Streckenhälfte;
 *  - kein Power/Spirit-Anteil, Eignung monoton, starker Läufer im Mittel schneller als schwacher;
 *  - Modul eingeklammert (`hash-aus`), kein `rr()`, kein `Math.random`, nichts an Läuferobjekten.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

const WURZEL = path.resolve(__dirname, "..");
const lies = (n: string) => readFileSync(path.join(WURZEL, "arena-engine", n), "utf8");
const KARTEI = lies("63-10-takeshi-karteiblatt.js");
const MECHANIK = lies("63-11-takeshi-mechanik.js");
// seit Scheibe 3c rechnet O01 mit der Geometrie des Fegearms (TKI_FEG, tkiFegDurchgang, tkiPfad aus 61-15/61-16): ein Kern, eine Geometrie fuer Bild und Rechnung
const WELT = lies("61-15-takeshi-iso-welt.js");
const ZEIT = lies("61-16-takeshi-iso-zeitplan.js");

const kernHash = (a: number, b: number, c: number) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

type Pers = { key?: string; mut: number; geduld: number; hilfe: number; fairness: number; aggression: number };
type Werte = Record<string, number>;
type Eingabe = { id: string; name: string; team: string; slot: number; werte: Werte; pers: Pers };
type Ereignis = { t: number; station: string; art: string; akteur: string; ziel: string; abstand_m?: number; welle: string };
type Station = { id: string; von: number; bis: number; basis: number; strafe: number; wartet: number; hilfe: number; versuche: number; nerven: number; weg: string; ereignisse: Ereignis[] };
type LaeuferErg = { id: string; zielzeit: number; platz: number; startVerzug: number; stationen: Station[]; wege: { von: number; bis: number }[]; nerven: number; helferPunkte: number; welle: string; team: string; slot: number };
type Erg = {
  ok: boolean; probleme?: string[]; gesamtDauer: number; kurs: string[];
  wellen: { id: string; gruppe: number; teams: string[]; laeufer: string[]; start: number; dauer: number; platzFolge: string[]; fotofinish: unknown[] }[];
  laeufer: Record<string, LaeuferErg>; ereignisse: Ereignis[];
};
const m = new Function(
  "kernHash",
  `${KARTEI}\n${MECHANIK}\n${WELT}\n${ZEIT}\nreturn { TK_HINDERNISSE, TK_NORM, TK_ABLAUF, TK_STATION_REGELN, TK_KURS_STANDARD, tkPoolRennen, tkPoolPruefen, tkPoolKarte, tkPoolNorm, tkPoolEignung, tkPoolStationE, tkPoolBasisZeit, tkPoolZufall, tkPoolKursPruefen };`,
)(kernHash) as {
  TK_HINDERNISSE: { id: string; werte: Werte; spanneMin: number; spanneMax: number }[];
  TK_NORM: { unten: number; oben: number; min: number; max: number };
  TK_ABLAUF: { versucheMax: number };
  TK_STATION_REGELN: Record<string, unknown>;
  TK_KURS_STANDARD: { id: string; pos: number }[];
  tkPoolRennen: (o: Record<string, unknown>) => Erg;
  tkPoolPruefen: (e: Erg) => string[];
  tkPoolKarte: () => { powerSpiritAnteil: boolean; kursProbleme: string[]; stationen: { id: string; werte: Werte }[] };
  tkPoolNorm: (v: number) => number;
  tkPoolEignung: (w: Werte, a: Werte) => number;
  tkPoolStationE: (w: Werte, id: string) => number;
  tkPoolBasisZeit: (id: string, E: number) => number;
  tkPoolZufall: (s: number) => () => number;
  tkPoolKursPruefen: (k?: unknown) => string[];
};

const WERTE = ["will", "determination", "charisma", "intelligence", "awareness", "torment", "stamina", "dexterity", "health", "speed"];
const ARTEN: Pers[] = [
  { mut: 0.925, geduld: 0.18, hilfe: 0.16, fairness: 0.3, aggression: 0.82 },
  { mut: 0.35, geduld: 0.75, hilfe: 0.19, fairness: 0.55, aggression: 0.35 },
  { mut: 0.45, geduld: 0.42, hilfe: 0.575, fairness: 0.75, aggression: 0.3 },
  { mut: 0.55, geduld: 0.48, hilfe: 0.395, fairness: 0.6, aggression: 0.52 },
  { mut: 0.5, geduld: 0.5, hilfe: 0.82, fairness: 0.7, aggression: 0.32 },
  { mut: 0.6, geduld: 0.57, hilfe: 0.28, fairness: 0.4, aggression: 0.58 },
];
/** Kader mit gemischten Werten, eindeutige Namen; Team-IDs absichtlich keine Zahlenfolge. */
function kader(teams: string[], k: number, saat: number, fest?: number): Eingabe[] {
  const z = m.tkPoolZufall(saat * 977 + 13);
  const aus: Eingabe[] = [];
  for (const t of teams)
    for (let s = 1; s <= k; s++) {
      const werte: Werte = {};
      for (const w of WERTE) werte[w] = fest ?? Math.round(2 + z() * 92);
      aus.push({ id: `${t}/${s}`, name: `L ${t} ${s}`, team: t, slot: s, werte, pers: ARTEN[Math.floor(z() * ARTEN.length)] });
    }
  return aus;
}
const teamNamen = (n: number) => Array.from({ length: n }, (_, i) => (i % 3 === 0 ? `Team-${i * 7 + 3}` : i % 3 === 1 ? `ZZ${String.fromCharCode(65 + i)}` : `x_${i}`));
const SAATEN = [1, 2, 3, 4];
const rennen = (teams: string[], k: number, saat: number, extra: Record<string, unknown> = {}) =>
  m.tkPoolRennen({ laeufer: kader(teams, k, saat), teams, k, saat, ...extra });

describe("Takeshi-Mechanik: Daten und Funktionen", () => {
  it("kein Power/Spirit-Anteil, Summen 100, Kurs in Ordnung, Kanone in der zweiten Hälfte", () => {
    const karte = m.tkPoolKarte();
    expect(karte.powerSpiritAnteil).toBe(false);
    expect(karte.kursProbleme).toEqual([]);
    for (const s of karte.stationen) {
      expect(Object.values(s.werte).reduce((a, b) => a + b, 0), s.id).toBe(100);
      expect(Object.keys(s.werte).some((k) => k === "power" || k === "spirit"), s.id).toBe(false);
    }
    expect(MECHANIK.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n")).not.toMatch(/\b(power|spirit)\s*:/);
    expect(m.TK_KURS_STANDARD.find((e) => e.id === "O02")!.pos).toBeGreaterThan(0.5);
    expect(m.tkPoolKursPruefen(["O01", "O02", "O03"]).join()).toContain("zweiten Streckenhaelfte");
    expect(m.tkPoolRennen({ laeufer: kader(["a", "b"], 2, 1), kurs: ["O02", "O01", "O03", "O04"], saat: 1 }).ok).toBe(false);
  });

  it("Eignung ist monoton: mehr Wert gibt nie weniger E und nie mehr Zeit; Normierung 0,25 bis 0,9", () => {
    expect(m.tkPoolNorm(0)).toBeCloseTo(0.25, 9);
    expect(m.tkPoolNorm(m.TK_NORM.unten)).toBeCloseTo(0.25, 9);
    expect(m.tkPoolNorm(m.TK_NORM.oben)).toBeCloseTo(0.9, 9);
    expect(m.tkPoolNorm(100)).toBeCloseTo(0.9, 9);
    for (const h of m.TK_HINDERNISSE) {
      const w: Werte = Object.fromEntries(WERTE.map((k) => [k, 10]));
      for (const k of Object.keys(h.werte)) {
        let letztE = -1, letzteZeit = 1e9;
        for (let v = 0; v <= 100; v += 5) {
          const x = { ...w, [k]: v };
          const E = m.tkPoolStationE(x, h.id), t = m.tkPoolBasisZeit(h.id, E);
          expect(E, `${h.id} ${k} ${v}`).toBeGreaterThanOrEqual(letztE - 1e-12);
          expect(t, `${h.id} ${k} ${v}`).toBeLessThanOrEqual(letzteZeit + 1e-12);
          expect(t).toBeGreaterThanOrEqual(h.spanneMin - 1e-9);
          expect(t).toBeLessThanOrEqual(h.spanneMax + 1e-9);
          letztE = E; letzteZeit = t;
        }
      }
    }
  });

  it("Modul ist eingeklammert und fasst weder rr() noch Math.random an", () => {
    expect(MECHANIK).toMatch(/^ {2}\/\/ <hash-aus> /);
    expect(MECHANIK.trimEnd().endsWith("// </hash-aus>")).toBe(true);
    const code = MECHANIK.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n");
    expect(code).not.toMatch(/\brr\(/);
    expect(code).not.toMatch(/Math\.random/);
    expect(code).not.toMatch(/teams\[0\]|user_local/);
  });
});

describe("Takeshi-Mechanik: Rennen für 2 bis 20 Teams und 2 bis 6 Slots", () => {
  for (const nTeams of [2, 4, 8, 20]) {
    for (const k of [2, 3, 6]) {
      it(`${nTeams} Teams, k=${k}: alle im Ziel, Buchhaltung, Plätze, Wellen`, () => {
        const teams = teamNamen(nTeams);
        for (const saat of SAATEN.slice(0, nTeams >= 8 ? 2 : 4)) {
          const e = rennen(teams, k, saat);
          expect(e.ok).toBe(true);
          expect(m.tkPoolPruefen(e)).toEqual([]);
          const ids = Object.keys(e.laeufer);
          expect(ids).toHaveLength(nTeams * k);
          // jeder Slot hat eine sichtbare Aufgabe (läuft den Kurs): alle vier Stationen, fünf Wegstücke
          const stationsfolge = e.kurs.join(",");
          for (const id of ids) {
            const l = e.laeufer[id];
            expect(l.stationen.map((s) => s.id).join(","), id).toBe(stationsfolge);
            expect(l.wege).toHaveLength(e.kurs.length + 1);
            expect(l.zielzeit).toBeGreaterThan(0);
            let summe = l.startVerzug;
            for (const w of l.wege) summe += w.bis - w.von;
            for (const s of l.stationen) {
              summe += s.bis - s.von;
              expect(s.versuche, `${id} ${s.id}`).toBeGreaterThanOrEqual(1);
              expect(s.versuche, `${id} ${s.id}`).toBeLessThanOrEqual(m.TK_ABLAUF.versucheMax - 1);
              expect(s.bis - s.von, `${id} ${s.id}`).toBeCloseTo(s.basis + s.strafe + s.wartet + s.hilfe, 5);
            }
            expect(l.zielzeit, id).toBeCloseTo(summe, 5);
            expect(l.nerven).toBeGreaterThanOrEqual(0);
            expect(l.nerven).toBeLessThanOrEqual(100);
          }
          // Wellen: Gruppen aus höchstens vier Teams, Slots (1,2), (3,4), (5,6); je Welle Plätze 1..n
          const nw = Math.ceil(k / 2);
          expect(e.wellen.length).toBe(Math.ceil(nTeams / 4) * nw);
          for (const w of e.wellen) {
            expect(w.teams.length).toBeLessThanOrEqual(4);
            const n = w.laeufer.length;
            expect(w.laeufer.map((i) => e.laeufer[i].platz).sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
            const erwartet = w.teams.length * (k % 2 === 1 && w.id.endsWith("W" + nw) ? 1 : 2);
            expect(n, w.id).toBe(erwartet);
            for (const i of w.laeufer) expect(e.laeufer[i].welle).toBe(w.id);
          }
          // jede Gruppe läuft ihre Wellen nacheinander
          for (const g of new Set(e.wellen.map((w) => w.gruppe))) {
            const ws = e.wellen.filter((w) => w.gruppe === g).sort((a, b) => a.nr - b.nr);
            for (let i = 1; i < ws.length; i++) expect(ws[i].start).toBeGreaterThanOrEqual(ws[i - 1].start + ws[i - 1].dauer);
          }
        }
      });
    }
  }

  it("deterministisch aus der Saat; andere Saat gibt andere Ausgabe", () => {
    const teams = teamNamen(4);
    const a = JSON.stringify(rennen(teams, 6, 5)), b = JSON.stringify(rennen(teams, 6, 5)), c = JSON.stringify(rennen(teams, 6, 6));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it("Teams sind nur Ids aus der Eingabe (keine feste Teamzahl, keine feste Reihenfolge)", () => {
    for (const n of [1, 2, 3, 5, 7, 9, 13, 16]) {
      const teams = teamNamen(n);
      const e = rennen(teams, 4, 2);
      expect(e.ok).toBe(true);
      expect(Object.keys(e.laeufer)).toHaveLength(n * 4);
      expect(new Set(e.wellen.flatMap((w) => w.teams))).toEqual(new Set(teams));
      expect(Math.max(...e.wellen.map((w) => w.teams.length))).toBeLessThanOrEqual(4);
    }
  });
});

describe("Takeshi-Mechanik: Stationsregeln", () => {
  const lauf = () => {
    const aus: Erg[] = [];
    for (const saat of [1, 2, 3, 4, 5, 6]) aus.push(rennen(teamNamen(4), 6, saat));
    return aus;
  };

  it("Brücke: kein Wegwechsel (eine Gabelung je Läufer, Sturz heißt von vorn), kein Ausscheiden", () => {
    let stuerze = 0;
    for (const e of lauf()) {
      for (const l of Object.values(e.laeufer)) {
        const o03 = l.stationen.filter((s) => s.id === "O03");
        expect(o03).toHaveLength(1);
        const stuerzeHier = e.ereignisse.filter((x) => x.art === "bruecke_sturz" && x.ziel === l.id).length;
        if (stuerzeHier > 0) {
          stuerze += stuerzeHier;
          expect(o03[0].weg.startsWith("bruecke")).toBe(true);
          expect(o03[0].versuche).toBe(stuerzeHier + 1);
          expect(o03[0].strafe).toBeGreaterThanOrEqual(4 * stuerzeHier - 1e-6);
        }
        expect(l.zielzeit).toBeGreaterThan(0);
      }
    }
    expect(stuerze).toBeGreaterThan(0);
  });

  it("Mauer: Räuberleiter nur mit Helfer zur selben Zeit (Helferpunkt, Nähe), Seil nie von zwei zugleich", () => {
    let leitern = 0, seile = 0;
    for (const e of lauf()) {
      const ph = new Map<string, number>();
      for (const x of e.ereignisse.filter((y) => y.art === "raeuberleiter")) {
        leitern++;
        const k = e.laeufer[x.ziel], h = e.laeufer[x.akteur];
        const sk = k.stationen.find((s) => s.id === "O04")!, sh = h.stationen.find((s) => s.id === "O04")!;
        expect(k.welle).toBe(h.welle);
        expect(sk.weg.startsWith("leiter")).toBe(true);
        expect(sh.weg).toBe("helfer");
        expect(sh.hilfe).toBeGreaterThan(0);
        // beide am Fuß der Mauer, als die Leiter steht
        expect(x.t).toBeGreaterThanOrEqual(Math.max(sk.von, sh.von) - 1e-6);
        expect(x.t).toBeLessThanOrEqual(Math.min(sk.bis, sh.bis) + 1e-6);
        expect(x.abstand_m!).toBeLessThanOrEqual(1.4);
        ph.set(h.id, (ph.get(h.id) ?? 0) + 1);
      }
      for (const l of Object.values(e.laeufer)) expect(l.helferPunkte, l.id).toBe(ph.get(l.id) ?? 0);
      // alle mit weg "leiter" haben genau einen Helfer-Eintrag
      for (const l of Object.values(e.laeufer)) {
        const s = l.stationen.find((x) => x.id === "O04")!;
        if (s.weg.startsWith("leiter")) expect(e.ereignisse.filter((x) => x.art === "raeuberleiter" && x.ziel === l.id)).toHaveLength(1);
      }
      for (const w of e.wellen) {
        const seil = w.laeufer.map((i) => e.laeufer[i].stationen.find((s) => s.id === "O04")!).filter((s) => s.weg === "seil")
          .map((s) => [s.von + s.wartet, s.von + s.wartet + s.basis]).sort((a, b) => a[0] - b[0]);
        seile += seil.length;
        for (let i = 1; i < seil.length; i++) expect(seil[i][0], w.id).toBeGreaterThanOrEqual(seil[i - 1][1] - 1e-6);
      }
    }
    expect(leitern).toBeGreaterThan(0);
    expect(seile).toBeGreaterThan(0);
  });

  it("Kanone: nie zweimal dieselbe Figur in Folge, Ziel ist in der Welle, Einschlag nur bei Treffer", () => {
    let schuesse = 0;
    for (const e of lauf()) {
      for (const w of e.wellen) {
        const folge = e.ereignisse.filter((x) => x.welle === w.id && (x.art === "einschlag" || x.art === "ausgewichen"));
        schuesse += folge.length;
        for (let i = 1; i < folge.length; i++) expect(folge[i].ziel, w.id).not.toBe(folge[i - 1].ziel);
        for (const x of folge) expect(w.laeufer).toContain(x.ziel);
        for (const x of e.ereignisse.filter((y) => y.welle === w.id && y.art === "einschlag")) {
          const s = e.laeufer[x.ziel].stationen.find((q) => q.id === "O02")!;
          expect(s.strafe).toBeGreaterThanOrEqual(7 - 1e-6);
        }
      }
    }
    expect(schuesse).toBeGreaterThan(0);
  });

  it("Fegearm und Ereignisse: Akteur und Ziel stehen in jedem Ereignis, Schubs nur in Nähe, Gelb nur mit Akteur", () => {
    let schubs = 0;
    // seit Scheibe 3c (Geometrie des Fegearms: der Schubser steht 1,2 m hinter dem Zögerer und der Schubs muss ihn in den Arm treffen) ist das Schubsen selten
    // (etwa jede zehnte Welle mit 24 Läufern, kaum je bei 8); darum über mehr Saaten gesucht
    const viele = [1, 2, 3, 4, 5, 6];
    for (let s = 7; s <= 60; s++) viele.push(s);
    for (const saat of viele) {
      const e = rennen(teamNamen(4), 6, saat);
      for (const x of e.ereignisse) {
        expect(x.akteur, x.art).toBeTruthy();
        expect(x.ziel, x.art).toBeTruthy();
        if (x.art === "schubs") { schubs++; expect(x.abstand_m!).toBeLessThanOrEqual(1.4); }
        if (x.art === "gelb") expect(e.laeufer[x.akteur]).toBeTruthy();
      }
    }
    expect(schubs).toBeGreaterThan(0);
  });

  it("Tür-Wissen: ein Läufer, der nach einem Wand-Treffer ankommt, wählt diese Tür nicht mehr", () => {
    let wissen = 0;
    for (const e of lauf()) for (const l of Object.values(e.laeufer)) if (l.stationen.find((s) => s.id === "O03")!.weg.includes("Wissen")) wissen++;
    expect(wissen).toBeGreaterThan(0);
  });
});

describe("Takeshi-Mechanik: langer Kurs (Scheibe 4 und 5: Dornenhecke, Leuchtpfad, Band, Torwächter, Rätseltor, Schlammgrube)", () => {
  const lang = (teams: string[], k: number, saat: number) => rennen(teams, k, saat, { kurs: "lang" });

  it("langer Kurs ist gültig, kurzer bleibt Standard; 2 bis 20 Teams, k=1 bis 6, Buchhaltung sauber, keiner scheidet aus", () => {
    expect(m.tkPoolKursPruefen("lang")).toEqual([]);
    for (const nTeams of [2, 4, 20]) {
      for (const k of [1, 3, 6]) {
        const e = lang(teamNamen(nTeams), k, 2);
        expect(e.ok).toBe(true);
        expect(m.tkPoolPruefen(e)).toEqual([]);
        expect(e.kurs.join(",")).toBe("O01,O03,O02,O04,O09,O08,O11,O07,O06,O05");
        for (const l of Object.values(e.laeufer)) expect(l.zielzeit).toBeGreaterThan(0);
      }
    }
  });

  it("Hecke: nur einer bricht durch (−10 Nerven), Läufer nach der Lücke nehmen Lücke oder Umweg; Pfad: Fehltritt nur mit Ereignis; Band: Rückrutschen nur mit Ereignis", () => {
    let durch = 0, falsch = 0, zurueck = 0;
    for (const saat of [1, 2, 3, 4, 5, 6]) {
      const e = lang(teamNamen(4), 6, saat);
      const d = e.ereignisse.filter((x) => x.art === "dornen_durch");
      expect(d.length).toBeLessThanOrEqual(e.wellen.length);   // höchstens einer je Welle
      durch += d.length;
      falsch += e.ereignisse.filter((x) => x.art === "platte_falsch").length;
      zurueck += e.ereignisse.filter((x) => x.art === "band_zurueck").length;
      for (const x of e.ereignisse) if (["dornen_durch", "platte_falsch", "band_zurueck"].includes(x.art)) { expect(x.akteur).toBeTruthy(); expect(x.ziel).toBeTruthy(); }
    }
    expect(durch).toBeGreaterThan(0);
    expect(falsch).toBeGreaterThan(0);
    expect(zurueck).toBeGreaterThan(0);
  });

  it("Scheibe 5: Spur spart genau eine Sekunde, Zuflüstern und Bluff haben Akteur und Ziel nah beieinander, Hieb und falsche Kombination nur mit Ereignis", () => {
    let spur = 0, ohneSpur = 0, flues = 0, bluff = 0, bluffAuf = 0, hieb = 0, falsch = 0;
    for (const saat of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const e = lang(teamNamen(4), 6, saat);
      expect(m.tkPoolPruefen(e)).toEqual([]);
      for (const l of Object.values(e.laeufer)) {
        const g = l.stationen.find((x) => x.id === "O05")!;
        if (g.weg.includes("Spur")) spur++; else ohneSpur++;
        expect(g.basis).toBeGreaterThanOrEqual(2 - 1e-9);
      }
      for (const x of e.ereignisse) {
        if (x.art === "zufluestern") { flues++; expect(x.abstand_m!).toBeLessThanOrEqual(1.4); expect(e.laeufer[x.akteur]).toBeTruthy(); expect(e.laeufer[x.ziel]).toBeTruthy(); }
        if (x.art === "bluff") { bluff++; expect(x.abstand_m!).toBeLessThanOrEqual(1.4); expect(e.laeufer[x.akteur]).toBeTruthy(); expect(e.laeufer[x.ziel]).toBeTruthy(); }
        if (x.art === "bluff_auf") bluffAuf++;
        if (x.art === "hieb") hieb++;
        if (x.art === "tor_falsch") falsch++;
      }
      // Helferpunkt für jeden Zuflüsterer und Bluffer
      const helfer = Object.values(e.laeufer).reduce((a, l) => a + l.helferPunkte, 0);
      expect(helfer).toBeGreaterThanOrEqual(e.ereignisse.filter((x) => x.art === "zufluestern" || x.art === "bluff").length);
    }
    expect(spur).toBeGreaterThan(0);
    expect(ohneSpur).toBeGreaterThan(0);
    expect(flues).toBeGreaterThan(0);
    expect(bluff).toBeGreaterThan(0);
    expect(hieb).toBeGreaterThan(0);
    expect(falsch).toBeGreaterThan(0);
    void bluffAuf;
  });

  it("deterministisch aus der Saat", () => {
    expect(JSON.stringify(lang(teamNamen(4), 6, 9))).toBe(JSON.stringify(lang(teamNamen(4), 6, 9)));
  });
});

describe("Takeshi-Mechanik: Werte wirken", () => {
  it("starke Läufer sind im Mittel schneller als schwache (gleiche Persönlichkeiten)", () => {
    let starkSumme = 0, schwachSumme = 0, n = 0;
    for (const saat of [1, 2, 3, 4, 5]) {
      const lg: Eingabe[] = [];
      for (const [t, v] of [["Stark", 85], ["Schwach", 12]] as const)
        for (let s = 1; s <= 2; s++) lg.push({ id: `${t}${s}`, name: t, team: t, slot: s, werte: Object.fromEntries(WERTE.map((w) => [w, v])), pers: ARTEN[2] });
      const e = m.tkPoolRennen({ laeufer: lg, teams: ["Stark", "Schwach"], k: 2, saat });
      for (const l of Object.values(e.laeufer)) { if (l.team === "Stark") starkSumme += l.zielzeit; else schwachSumme += l.zielzeit; n++; }
    }
    expect(starkSumme / (n / 2)).toBeLessThan(schwachSumme / (n / 2) - 5);
  });

  it("jede Station verlangt andere Werte: ein Spezialist gewinnt dort, wo sein Wert zählt", () => {
    const basis = (id: string, hoch: string) => {
      const w: Werte = Object.fromEntries(WERTE.map((k) => [k, 20]));
      w[hoch] = 90;
      return m.tkPoolBasisZeit(id, m.tkPoolStationE(w, id));
    };
    expect(basis("O04", "charisma")).toBeLessThan(basis("O04", "speed"));
    expect(basis("O02", "will")).toBeLessThan(basis("O02", "charisma"));
    expect(basis("O01", "awareness")).toBeLessThan(basis("O01", "torment"));
    expect(basis("O03", "intelligence")).toBeLessThan(basis("O03", "speed"));
  });

  it("die reine Eignung (ohneForm) nimmt werteRein, sonst werte", () => {
    const lg = kader(["a", "b"], 2, 3).map((l) => ({ ...l, werteRein: Object.fromEntries(WERTE.map((w) => [w, 50])) }));
    const mit = m.tkPoolRennen({ laeufer: lg, teams: ["a", "b"], k: 2, saat: 3 });
    const rein = m.tkPoolRennen({ laeufer: lg, teams: ["a", "b"], k: 2, saat: 3, ohneForm: true });
    expect(JSON.stringify(mit)).not.toBe(JSON.stringify(rein));
    expect(m.tkPoolPruefen(rein)).toEqual([]);
  });
});

describe("Takeshi-Mechanik: Adapter und Sonden im Node-Motor", () => {
  const kontexte: ReturnType<typeof baueMotorKontext>[] = [];
  let A: { tkPoolRennen: (o?: Record<string, unknown>) => Erg & { probleme: string[] }; tkPoolKarte: () => { stempel: boolean } };
  beforeAll(async () => {
    const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
    const kontext = baueMotorKontext();
    kontexte.push(kontext);
    kontext.fenster.__olyArenaKader = { heim: [], gast: [], aufstellung: {}, mutatoren: [] };
    skripte.rezepte.runInContext(kontext.fenster);
    skripte.engine.runInContext(kontext.fenster);
    for (let i = 0; i < 5000 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
    A = kontext.fenster.__arena as typeof A;
    void vm;
  }, 120_000);
  afterAll(() => { for (const k of kontexte) k.aufraeumen(); });

  it("Stempel-Leser: ohne takeshiPool im Umschlag ist die Mechanik aus", () => {
    expect(A.tkPoolKarte().stempel).toBe(false);
  });

  it("Standardkader (aus SQUAD/OPP), vier Teams, k=6 und 2 bis 20 Teams: sauber gerechnet, mit und ohne Form", () => {
    for (const [teamsN, k] of [[4, 6], [2, 2], [8, 3], [20, 6]] as const) {
      for (const ohneForm of [false, true]) {
        const e = A.tkPoolRennen({ teamsN, k, saat: 7, ohneForm });
        expect(e.ok).toBe(true);
        expect(e.probleme, `${teamsN} Teams k=${k}`).toEqual([]);
        expect(Object.keys(e.laeufer)).toHaveLength(teamsN * k);
      }
    }
    const a = JSON.stringify(A.tkPoolRennen({ teamsN: 4, k: 6, saat: 9 })), b = JSON.stringify(A.tkPoolRennen({ teamsN: 4, k: 6, saat: 9 }));
    expect(a).toBe(b);
  }, 120_000);
});
