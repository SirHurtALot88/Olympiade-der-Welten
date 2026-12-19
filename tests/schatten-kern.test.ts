import { describe, expect, it } from "vitest";
import { erzeugeSchattenWelt, kappeVon, saatAus, schattenJahresabschluss, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { KADER_START } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

/** Erfundener Pool in der Groessenordnung des echten Spiels: 2.400 Spieler, Marktwert 2,5 bis 114, Median etwa 27. */
function pool(n = 2400): SpielerMw[] {
  const r = zufall(7);
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
}
const UNSER_BESTES6 = 300;

function welt(seed = "t") {
  return erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: UNSER_BESTES6, saison: 1, seed });
}

function top6(spieler: Array<{ p: string }>, mw: Map<string, number>): number {
  return spieler.map((v) => mw.get(v.p) ?? 0).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
}

describe("Schatten-Welt: Daten", () => {
  it("160 Klubs in vier Kontinenten mit je zwei Ligen zu 20", () => {
    expect(SCHATTEN_STAMM).toHaveLength(160);
    for (const k of ["AUR", "SOL", "BRU", "VES"]) {
      expect(SCHATTEN_STAMM.filter((t) => t.kontinent === k && t.ligaStufe === 1)).toHaveLength(20);
      expect(SCHATTEN_STAMM.filter((t) => t.kontinent === k && t.ligaStufe === 2)).toHaveLength(20);
    }
  });
});

describe("Schatten-Welt: Erstverteilung", () => {
  it("ist deterministisch und gibt keinen Spieler zweimal aus", () => {
    const a = welt("x");
    const b = welt("x");
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const ids = a.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(ids).size).toBe(ids.length);
    expect(JSON.stringify(welt("y"))).not.toBe(JSON.stringify(a));
  });

  it("haelt Kappe, Kadergroesse und laesst einen freien Pool uebrig", () => {
    const w = welt();
    const mw = new Map(pool().map((s) => [s.id, s.mw] as const));
    const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
    for (const team of w.teams) {
      const stamm = stammVon.get(team.id)!;
      expect(team.spieler.length).toBeLessThanOrEqual(KADER_START[team.k]);
      expect(team.spieler.length).toBeGreaterThanOrEqual(5);
      expect(top6(team.spieler, mw)).toBeLessThanOrEqual(kappeVon(stamm, UNSER_BESTES6) + 1e-6);
      for (const v of team.spieler) expect(v.e).toBeGreaterThan(1);
    }
    const vergeben = w.teams.reduce((a, t) => a + t.spieler.length, 0);
    expect(vergeben).toBeGreaterThan(1400);
    expect(2400 - vergeben).toBeGreaterThan(300);
  });

  it("schwache Kontinente nehmen schwaechere Spieler als starke", () => {
    const w = welt();
    const mw = new Map(pool().map((s) => [s.id, s.mw] as const));
    const schnitt = (k: string) => {
      const ts = w.teams.filter((t) => t.k === k);
      return ts.reduce((a, t) => a + top6(t.spieler, mw), 0) / ts.length;
    };
    expect(schnitt("AUR")).toBeGreaterThan(schnitt("BRU") * 1.2);
    expect(schnitt("SOL")).toBeGreaterThan(schnitt("VES") * 1.2);
  });
});

describe("Schatten-Welt: Jahresabschluss", () => {
  it("laeuft ueber fuenf Saisons ohne Schuldenspirale, Doppelbesitz oder Verlust der Kappe", () => {
    const alle = pool();
    const mw = new Map(alle.map((s) => [s.id, s.mw] as const));
    let w = welt();
    for (let saison = 2; saison <= 6; saison += 1) {
      const belegt = new Set(w.teams.flatMap((t) => t.spieler.map((v) => v.p)));
      const frei = alle.filter((s) => !belegt.has(s.id));
      const ergebnis = schattenJahresabschluss({
        welt: w,
        stamm: SCHATTEN_STAMM,
        mwVon: (id) => mw.get(id),
        freiePool: frei,
        besetzt: new Set(),
        unserBestes6: UNSER_BESTES6,
        faktor: 1,
        saison,
        seed: "t",
      });
      w = ergebnis.welt;
      const ids = w.teams.flatMap((t) => t.spieler.map((v) => v.p));
      expect(new Set(ids).size).toBe(ids.length);
      expect(w.letzterAbschluss).toBe(saison);
      const imMinus = w.teams.filter((t) => t.kasse < 0).length;
      expect(imMinus).toBeLessThan(16);
    }
    expect(w.verlauf.length).toBe(4 * 5);
    const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
    for (const team of w.teams) expect(top6(team.spieler, mw)).toBeLessThanOrEqual(1.1 * kappeVon(stammVon.get(team.id)!, UNSER_BESTES6) + 1e-6);
  });

  it("bucht dieselbe Saison nie zweimal", () => {
    const w = welt();
    const mw = new Map(pool().map((s) => [s.id, s.mw] as const));
    const eingabe = { welt: w, stamm: SCHATTEN_STAMM, mwVon: (id: string) => mw.get(id), freiePool: [], besetzt: new Set<string>(), unserBestes6: UNSER_BESTES6, faktor: 1, saison: 2, seed: "t" };
    const einmal = schattenJahresabschluss(eingabe);
    const zweimal = schattenJahresabschluss({ ...eingabe, welt: einmal.welt });
    expect(zweimal.welt).toBe(einmal.welt);
  });

  it("entfernt Spieler, die inzwischen bei uns spielen, aus dem Ausland", () => {
    const w = welt();
    const mw = new Map(pool().map((s) => [s.id, s.mw] as const));
    const weg = w.teams[0]!.spieler[0]!.p;
    const ergebnis = schattenJahresabschluss({ welt: w, stamm: SCHATTEN_STAMM, mwVon: (id) => mw.get(id), freiePool: [], besetzt: new Set([weg]), unserBestes6: UNSER_BESTES6, faktor: 1, saison: 2, seed: "t" });
    expect(ergebnis.welt.teams.flatMap((t) => t.spieler.map((v) => v.p))).not.toContain(weg);
  });

  it("Saatwert ist stabil", () => {
    expect(saatAus("a")).toBe(saatAus("a"));
    expect(saatAus("a")).not.toBe(saatAus("b"));
  });
});
