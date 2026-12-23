import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * DUELLE NACHEINANDER + HOCKEY GEZEIGT = GEBUCHT AM TOR (28.11., docs/design/duelle-nacheinander-hockey2v2-28-11.md).
 *
 * (s) Chris (27.11.): „es soll duell für duell gespielt werden! sonst verliert man den überblick“. Tennis und Speed-Schach
 *     enthuellen ihre vorab gerechneten Runden jetzt Platz fuer Platz (wie Fechtstaffel und Heber-Duelle).
 *     Speed-Schach seit 23.12. (Chris 15.12.: „bei 6 Spielern zwei Bretter zugleich“): je zwei Bretter als Welle, beide
 *     nebeneinander im Bild, die Zuege abwechselnd; bei ungerader Zahl steht das letzte Brett allein. Waechter:
 *       - die Enthuellungsfolge ist zusammenhaengend je Duell (jedes Duell genau ein Block), die Kamera folgt ihr;
 *       - die Wertung ist in beiden Reihenfolgen bit-gleich (Seitenstand UND Boxscore, auch Speed-Schachs Remis als
 *         Mannschaftstaktik, das am Stand der anderen Bretter haengt), ueber Kader, Feldgroessen und Saaten.
 * (x) Chris (27.11.): „im 2v2 ist der puck gerade 2x quasi ins tor geflogen optisch aber es hat nicht gezählt und er ist
 *     daneben teleportiert“. Waechter: der GEZEIGTE Puck liegt genau so oft im Netz, wie Tore gebucht sind, und ein neu
 *     freier Puck springt nie mehr als 40 px auf einmal -- im 2 gegen 2, 3 gegen 3 und 6 gegen 6. Mit der alten Anzeige
 *     (Messhebel `hockeyPuckBild("alt")`) liegt er im 2 gegen 2 deutlich oefter im Netz, als Tore fallen (der Befund).
 *     Der Prototyp „Defensive Wall bleibt hinten“ ist im Standard aus (Fingerabdruck unveraendert).
 */

type Seiten = [number, number];
type Ergebnis = { seiten: Seiten; boxscore: Array<{ name: string; wert: number }> };
type Folge = { folge: Array<number | null>; fokus: Array<number | null>; nacheinander: boolean; wellen: number[][] | null };
type TorSonde = { imNetz: Seiten; gebucht: Seiten; spruenge: { anzahl: number; max: number }; feld: Seiten };
type Arena = {
  spieleBuehneDuell: (d: string, saat: number) => Ergebnis;
  spiele: (d: string, saat: number) => unknown;
  kaderSetzen: (k: unknown) => unknown;
  duellReihenfolge: (f?: "parallel" | "nacheinander") => string;
  duellEnthuellungsFolge: (d: string, saat: number) => Folge;
  hockeyPuckBild: (f?: "alt" | "neu" | null) => string;
  hockeyRollen?: (r: unknown) => unknown;
  hockeyTorSonde: (saat: number) => TorSonde;
  hockeyWall: (an?: boolean | null) => boolean;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
type KaderSpieler = { n: string };
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"))
  .varianten as Array<{ heim: KaderSpieler[]; gast: KaderSpieler[] }>;

let K: ReturnType<typeof baueMotorKontext>;
let A: Arena;
beforeAll(async () => {
  const skripte = ladeMotorSkripte(MOCKUPS);
  K = baueMotorKontext();
  skripte.rezepte.runInContext(K.fenster);
  skripte.engine.runInContext(K.fenster);
  for (let i = 0; i < 2000 && !K.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  A = K.fenster.__arena as Arena;
}, 120_000);
afterAll(() => K?.aufraeumen());

const setzeKader = (vi: number, feld: number) =>
  A.kaderSetzen({ heim: familie[vi]!.heim.slice(0, feld), gast: familie[vi]!.gast.slice(0, feld) });

/** Jeder Schluessel bildet genau EINEN zusammenhaengenden Block. */
function bloecke(folge: Array<number | null>): Array<number | null> {
  const out: Array<number | null> = [];
  for (const k of folge) if (out[out.length - 1] !== k) out.push(k);
  return out;
}

describe("(s) Duelle nacheinander: Tennis und Speed-Schach", () => {
  for (const d of ["tennis", "speed-schach"]) {
    it(`${d}: ein Duell nach dem anderen, Kamera folgt`, () => {
      expect(A.duellReihenfolge()).toBe("nacheinander");
      // Je Block (Dauer-Regel 30.11.: Tennis spielt mehrere Bloecke, in jedem Block wieder Platz 1 zuerst) gilt dieselbe
      // Reihenfolge; geprueft wird sie hier auf EINEM Block (Regel "alt"), die Bloecke selbst prueft dauer-nach-kadergroesse.
      const hebel = A as unknown as { dauerBloecke: (r: unknown) => void };
      hebel.dauerBloecke("alt");
      for (const feld of [6, 5, 4, 2]) {
        setzeKader(0, feld);
        for (const saat of [1, 7, 42]) {
          const f = A.duellEnthuellungsFolge(d, saat);
          const ziel = `${d} Feld ${feld} Saat ${saat}`;
          expect(f.nacheinander, ziel).toBe(true);
          // Schach: Einheit ist die Welle (zwei Bretter), Tennis: das einzelne Duell.
          const einheit = (k: number | null) => (f.wellen && k != null ? f.wellen.findIndex((w) => w.includes(k)) : k);
          if (d === "speed-schach") {
            const bretter = [...new Set(f.folge.filter((k): k is number => k != null))].sort((x, y) => x - y);
            const soll: number[][] = [];
            for (let i = 0; i < bretter.length; i += 2) soll.push(bretter.slice(i, i + 2));
            expect(f.wellen, ziel).toEqual(soll);
            // In einer Zweier-Welle ziehen die Bretter abwechselnd, jedes kommt gleich oft dran.
            for (const w of soll.filter((x) => x.length === 2)) {
              const teil = f.folge.filter((k) => k != null && w.includes(k));
              teil.forEach((k, i) => expect(k, `${ziel} Zug ${i}`).toBe(w[i % 2]));
            }
          } else expect(f.wellen, ziel).toBeNull();
          const b = bloecke(f.folge.map(einheit));
          // Jedes Duell (jede Welle) genau ein Block, aufsteigend (Platz/Brett 1 zuerst).
          expect(new Set(b).size, ziel).toBe(b.length);
          expect([...b].sort((x, y) => (x ?? 99) - (y ?? 99)), ziel).toEqual(b);
          // Die Kamera springt nie zu einem frueheren Duell zurueck und besucht jedes laufende Duell in derselben Folge.
          const fokus = f.fokus.filter((k) => k != null).map(einheit);
          expect(bloecke(fokus), ziel).toEqual(b.filter((k) => k != null));
        }
      }
      // Gegenprobe: die alte Reihenfolge wechselt nach jeder Runde den Platz.
      A.duellReihenfolge("parallel");
      try {
        setzeKader(0, 6);
        const alt = A.duellEnthuellungsFolge(d, 1);
        expect(alt.nacheinander).toBe(false);
        expect(bloecke(alt.folge).length).toBeGreaterThan(20);
      } finally {
        A.duellReihenfolge("nacheinander");
        hebel.dauerBloecke(null);
      }
      // Neue Regel: jeder Block startet wieder bei Platz/Brett 1, die Folge bleibt "nacheinander".
      setzeKader(0, 6);
      const neu = A.duellEnthuellungsFolge(d, 1);
      expect(neu.nacheinander).toBe(true);
    }, 240_000);

    it(`${d}: Wertung in beiden Reihenfolgen bit-gleich`, () => {
      let halbe = 0;
      for (const vi of [0, 1, 2]) {
        for (const feld of [6, 5, 3]) {
          setzeKader(vi, feld);
          for (let saat = 1; saat <= 12; saat += 1) {
            A.duellReihenfolge("parallel");
            const p = JSON.stringify([A.spieleBuehneDuell(d, saat), A.spiele(d, saat)]);
            A.duellReihenfolge("nacheinander");
            const erg = A.spieleBuehneDuell(d, saat);
            const q = JSON.stringify([erg, A.spiele(d, saat)]);
            expect(q, `${d} Kader ${vi} Feld ${feld} Saat ${saat}`).toBe(p);
            if (!Number.isInteger(erg.seiten[0])) halbe += 1;
          }
        }
      }
      // Speed-Schach: das Remis als Mannschaftstaktik kommt in der Stichprobe vor (sonst prueft der Test es nicht).
      if (d === "speed-schach") expect(halbe).toBeGreaterThan(0);
    }, 240_000);
  }
});

describe("(x) Hockey: gezeigt = gebucht am Tor, kein Teleport", () => {
  it("der gezeigte Puck liegt genau bei Toren im Netz und springt nicht (2v2, 3v3, 6v6)", () => {
    expect(A.hockeyPuckBild()).toBe("neu");
    for (const feld of [2, 3, 6]) {
      for (const vi of [0, 1]) {
        setzeKader(vi, feld);
        for (const saat of [1, 7]) {
          const s = A.hockeyTorSonde(saat + vi * 13);
          const ziel = `Feld ${feld} Kader ${vi} Saat ${saat}`;
          expect(s.feld, ziel).toEqual([feld, feld]);
          expect(s.imNetz, ziel).toEqual(s.gebucht);
          expect(s.spruenge.anzahl, ziel).toBe(0);
        }
      }
    }
  }, 300_000);

  it("Befund: mit der alten Anzeige liegt der Puck im 2v2 oefter im Netz, als Tore fallen, und springt", () => {
    A.hockeyPuckBild("alt");
    // Der Befund stammt von der Torwart-Regel vom 22.11. (vor den Hockey-Rollen, 28.11.): mit Rollen steht die Defensive im 2v2
    // hinter der Scheibe, die Schuesse kommen aus anderen Winkeln, und die Zaehlung der alten Anzeige ist nicht mehr dieselbe.
    if (A.hockeyRollen) A.hockeyRollen("alt");
    try {
      setzeKader(0, 2);
      let zuviel = 0, spruenge = 0;
      for (const saat of [1, 2, 3]) {
        const s = A.hockeyTorSonde(saat);
        zuviel += s.imNetz[0] + s.imNetz[1] - s.gebucht[0] - s.gebucht[1];
        spruenge += s.spruenge.anzahl;
      }
      expect(zuviel).toBeGreaterThan(5);
      expect(spruenge).toBeGreaterThan(10);
    } finally {
      A.hockeyPuckBild("neu");
      if (A.hockeyRollen) A.hockeyRollen(null);
    }
  }, 120_000);

  it("Defensive-Wall-Prototyp ist im Standard aus", () => {
    expect(A.hockeyWall()).toBe(false);
  });
});
