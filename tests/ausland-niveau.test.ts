import { describe, expect, it } from "vitest";
import { erzeugeSchattenWelt, niveauLageMitSpitze, niveauMitteVon, niveauPassung, schattenJahresabschluss, zufall, type NiveauEingabe, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { KADER_ZIEL_NEU, NIVEAU_MITTE, NIVEAU_SPITZE } from "@/lib/schatten/schatten-parameter";

/** Erfundener Pool wie im Spiel: 2.400 Spieler, Marktwert 2,5 bis 114, Median etwa 27. */
function pool(n = 2400): SpielerMw[] {
  const r = zufall(7);
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
}
const POOL = pool();
const MW = new Map(POOL.map((s) => [s.id, s.mw] as const));

/** Lage im Pool wie im Spiel: Anteil der Spieler mit hoeherem Marktwert. */
function niveau(): NiveauEingabe {
  const absteigend = POOL.map((s) => s.mw).sort((a, b) => b - a);
  const n = absteigend.length - 1;
  const spitzeAb = absteigend[Math.floor(NIVEAU_SPITZE * n)]!;
  return { spitze: (mw) => mw >= spitzeAb, lage: (mw) => niveauLageMitSpitze(absteigend.filter((x) => x > mw).length / n) };
}

const stamm = (kontinent: "AUR" | "SOL" | "BRU" | "VES", ligaStufe: 1 | 2 = 1, ruf = 50) => ({ id: `${kontinent}-${ligaStufe}`, kontinent, ligaStufe, ruf });

function welt(mitNiveau: boolean) {
  return erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: POOL, unserBestes6: 300, saison: 0, seed: "n", bremse: "neu", niveau: mitNiveau ? niveau() : undefined });
}

function top6(spieler: Array<{ p: string }>): number {
  return spieler.map((v) => MW.get(v.p) ?? 0).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
}

function schnittTop6(w: ReturnType<typeof welt>, k: string): number {
  const ts = w.teams.filter((t) => t.k === k);
  return ts.reduce((a, t) => a + top6(t.spieler), 0) / ts.length;
}

describe("Auslandsstaerke: Zielband (Stempel auslandNiveau)", () => {
  it("Passung: im Band 1, zu starke fallen steil, schwaechere flach, nie hart null", () => {
    const aur = stamm("AUR");
    const mitte = niveauMitteVon(aur);
    expect(niveauPassung(aur, mitte)).toBeCloseTo(1, 6);
    const zuStark = niveauPassung(aur, mitte - 0.3);
    const zuSchwach = niveauPassung(aur, mitte + 0.3);
    expect(zuStark).toBeLessThan(zuSchwach);
    expect(zuStark).toBeGreaterThan(0);
    expect(zuSchwach).toBeGreaterThan(0.5);
  });

  it("Mitte: reiche Kontinente oben, arme unten, Liga 2 und kleiner Ruf weiter unten", () => {
    expect(NIVEAU_MITTE.AUR).toBeLessThan(NIVEAU_MITTE.SOL);
    expect(NIVEAU_MITTE.SOL).toBeLessThan(NIVEAU_MITTE.BRU);
    expect(NIVEAU_MITTE.BRU).toBeLessThan(NIVEAU_MITTE.VES);
    expect(niveauMitteVon(stamm("AUR", 2))).toBeGreaterThan(niveauMitteVon(stamm("AUR", 1)));
    expect(niveauMitteVon(stamm("AUR", 1, 20))).toBeGreaterThan(niveauMitteVon(stamm("AUR", 1, 90)));
  });

  it("ohne Angabe rechnet der Kern wie vorher (gleiche Welt Bit fuer Bit)", () => {
    const ohne = welt(false);
    const nochmal = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: POOL, unserBestes6: 300, saison: 0, seed: "n", bremse: "neu" });
    expect(JSON.stringify(nochmal)).toBe(JSON.stringify(ohne));
  });

  it("Erstverteilung: Rangfolge der Staerke AUR > SOL > BRU > VES, deutlich enger als ohne Band", () => {
    const mit = welt(true);
    const ohne = welt(false);
    const s = (k: string) => schnittTop6(mit, k);
    expect(s("AUR")).toBeGreaterThan(s("SOL"));
    expect(s("SOL")).toBeGreaterThan(s("BRU"));
    expect(s("BRU")).toBeGreaterThan(s("VES"));
    // Die Spitze des Auslands sinkt (die zu starken Spieler bleiben frei), die Rangfolge wird gespreizt.
    expect(s("AUR")).toBeLessThan(schnittTop6(ohne, "AUR"));
    expect(s("VES")).toBeLessThan(schnittTop6(ohne, "VES"));
    expect(s("AUR") / s("VES")).toBeGreaterThan(schnittTop6(ohne, "AUR") / schnittTop6(ohne, "VES"));
  });

  it("die besten Stars haben immer einen Klub, die naechste Stufe bleibt zum Teil frei, jeder Spieler hoechstens einmal vergeben", () => {
    const mit = welt(true);
    const ids = mit.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(ids).size).toBe(ids.length);
    const belegt = new Set(ids);
    const top100 = [...POOL].sort((a, b) => b.mw - a.mw).slice(0, 100);
    // Chris 20.12.: die Ultra-Top-Stars duerfen nicht ohne Team bleiben.
    const top40 = [...POOL].sort((a, b) => b.mw - a.mw).slice(0, 40);
    expect(top40.filter((s) => !belegt.has(s.id))).toHaveLength(0);
    const frei = top100.filter((s) => !belegt.has(s.id)).length;
    const freiOhne = (() => {
      const b = new Set(welt(false).teams.flatMap((t) => t.spieler.map((v) => v.p)));
      return top100.filter((s) => !b.has(s.id)).length;
    })();
    expect(frei).toBeGreaterThan(freiOhne + 10);
  });

  it("Kader bleiben fast so voll wie ohne Band (Ziel 14/14/13/12)", () => {
    const mit = welt(true);
    const ohne = welt(false);
    for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
      const n = (w: ReturnType<typeof welt>) => w.teams.filter((t) => t.k === k).reduce((a, t) => a + t.spieler.length, 0) / 40;
      expect(n(mit)).toBeLessThanOrEqual(KADER_ZIEL_NEU[k]);
      expect(n(mit)).toBeGreaterThan(n(ohne) - 1.5);
    }
  });

  it("Jahresabschluss mit Band bleibt gueltig: kein Doppelbesitz, keine Schulden-Spirale, Kader nicht ueber dem Hoechstkader", () => {
    const start = welt(true);
    const belegt = new Set(start.teams.flatMap((t) => t.spieler.map((v) => v.p)));
    const frei = POOL.filter((s) => !belegt.has(s.id));
    const ergebnis = schattenJahresabschluss({
      welt: start,
      stamm: SCHATTEN_STAMM,
      mwVon: (id) => MW.get(id),
      freiePool: frei,
      besetzt: new Set(),
      unserBestes6: 300,
      faktor: 1,
      saison: 1,
      seed: "n",
      bremse: "neu",
      niveau: niveau(),
    });
    const ids = ergebnis.welt.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of ergebnis.welt.teams) {
      expect(t.spieler.length).toBeLessThanOrEqual(16);
      expect(t.kasse).toBeGreaterThan(-200);
    }
  });
});
