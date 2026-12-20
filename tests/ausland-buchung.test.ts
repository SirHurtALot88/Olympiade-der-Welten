import { describe, expect, it } from "vitest";
import { auslandsEinnahmen, einnahmenVon, erzeugeSchattenWelt, schattenJahresabschluss, vermittleErsetzten, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { AUSLAND_TOPF_BREMSE } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenTeam } from "@/lib/schatten/schatten-typen";

const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
const BRU = SCHATTEN_STAMM.filter((s) => s.kontinent === "BRU" && s.ligaStufe === 1).map((s) => s.id);

function team(id: string, kasse: number, spieler: Array<[string, number]> = []): SchattenTeam {
  const stamm = stammVon.get(id)!;
  return { id, k: stamm.kontinent, liga: stamm.ligaStufe, kasse, spieler: spieler.map(([p, g]) => ({ p, g, e: 5 })) };
}
const mwTabelle: Record<string, number> = { x: 12, a1: 12, a2: 12, a3: 12, a4: 12, a5: 12, a6: 12 };
const mw = (id: string) => mwTabelle[id] ?? 12;
const einPlan = () => 80;

describe("ausland-buchung: Ersetzten weitergeben", () => {
  it("verkauft an den kassenstaerksten Klub, der zahlen kann: Geld wandert, nichts verschwindet", () => {
    const verkaeufer = team(BRU[0]!, 20);
    const reich = team(BRU[1]!, 200, [["a1", 2.5], ["a2", 2.5], ["a3", 2.5], ["a4", 2.5], ["a5", 2.5], ["a6", 2.5]]);
    const arm = team(BRU[2]!, 5, [["a1", 2.5]]);
    const teams = [verkaeufer, reich, arm];
    const vorher = teams.reduce((a, t) => a + t.kasse, 0);
    const ok = vermittleErsetzten({ teams, stammVon, verkaeufer, vertrag: { p: "x", g: 2.4, e: 6 }, mw, einPlan, saison: 3, rng: zufall(1), bremse: "neu" });
    expect(ok).toBe(true);
    expect(reich.spieler.some((v) => v.p === "x")).toBe(true);
    expect(reich.kasse).toBeLessThan(200);
    expect(verkaeufer.kasse).toBeGreaterThan(20);
    expect(teams.reduce((a, t) => a + t.kasse, 0)).toBeCloseTo(vorher, 1);
  });

  it("ohne Kaeufer (alle voll oder pleite) bleibt es beim Pool, der Aufrufer bucht dann die Abfindung", () => {
    const verkaeufer = team(BRU[0]!, 20);
    const voll = team(BRU[1]!, 200, Array.from({ length: 16 }, (_, i) => [`v${i}`, 2.5] as [string, number]));
    const pleite = team(BRU[2]!, -10, [["a1", 2.5]]);
    const teams = [verkaeufer, voll, pleite];
    expect(vermittleErsetzten({ teams, stammVon, verkaeufer, vertrag: { p: "x", g: 2.4, e: 6 }, mw, einPlan, saison: 3, rng: zufall(1), bremse: "neu" })).toBe(false);
    expect(verkaeufer.kasse).toBe(20);
  });

  it("nur mit schattenBremse neu (sonst Rueckweg alt)", () => {
    const verkaeufer = team(BRU[0]!, 20);
    const reich = team(BRU[1]!, 200, [["a1", 2.5]]);
    expect(vermittleErsetzten({ teams: [verkaeufer, reich], stammVon, verkaeufer, vertrag: { p: "x", g: 2.4, e: 6 }, mw, einPlan, saison: 3, rng: zufall(1), bremse: "alt" })).toBe(false);
  });
});

describe("ausland-buchung: Sponsor-Topf der Auslandsligen", () => {
  const liga = SCHATTEN_STAMM.filter((s) => s.kontinent === "VES" && s.ligaStufe === 2).slice(0, 5);
  const teams = liga.map((s, i) => team(s.id, 50, [[`p${i}a`, 4], [`p${i}b`, 6]]));

  it("alt = freie Formel wie bisher", () => {
    const e = auslandsEinnahmen({ teams, stammVon, faktor: 1.1, modus: "alt" });
    for (const s of liga) {
      expect(e.ist.get(s.id)).toBeCloseTo(einnahmenVon(s, 1.1), 6);
      expect(e.plan.get(s.id)).toBeCloseTo(einnahmenVon(s, 1), 6);
    }
    expect(e.topf).toEqual({});
  });

  it("neu = Topf aus den Ligagehaeltern, Verteilung nach Ruf, der Topf folgt dem Weltfaktor voll", () => {
    const eins = auslandsEinnahmen({ teams, stammVon, faktor: 1, modus: "neu" });
    const gehalt = teams.reduce((a, t) => a + t.spieler.reduce((b, v) => b + v.g, 0), 0);
    expect(eins.topf["VES-2"]).toBeCloseTo(gehalt, 1);
    const tief = auslandsEinnahmen({ teams, stammVon, faktor: 0.8, modus: "neu" });
    for (const t of teams) expect(tief.ist.get(t.id)!).toBeLessThan(eins.ist.get(t.id)!);
    // Mehr Gehalt in der Liga = mehr Einnahmen (Eingang folgt Ausgang), je Klub nach Ruf-Gewicht.
    const teurer = teams.map((t) => ({ ...t, spieler: t.spieler.map((v) => ({ ...v, g: v.g * 1.04 })) }));
    const mehr = auslandsEinnahmen({ teams: teurer, stammVon, faktor: 1, modus: "neu" });
    for (const t of teams) expect(mehr.plan.get(t.id)!).toBeGreaterThan(eins.plan.get(t.id)!);
  });

  it("die Bremse haelt den Topf je Saison innerhalb von +-6 %", () => {
    const eins = auslandsEinnahmen({ teams, stammVon, faktor: 1, modus: "neu" });
    const doppelt = teams.map((t) => ({ ...t, spieler: t.spieler.map((v) => ({ ...v, g: v.g * 2 })) }));
    const hoch = auslandsEinnahmen({ teams: doppelt, stammVon, faktor: 1, topfAlt: eins.topf, modus: "neu" });
    expect(hoch.topf["VES-2"]).toBeCloseTo(eins.topf["VES-2"]! * (1 + AUSLAND_TOPF_BREMSE), 1);
    const halb = teams.map((t) => ({ ...t, spieler: t.spieler.map((v) => ({ ...v, g: v.g * 0.2 })) }));
    const tief = auslandsEinnahmen({ teams: halb, stammVon, faktor: 1, topfAlt: eins.topf, modus: "neu" });
    expect(tief.topf["VES-2"]).toBeCloseTo(eins.topf["VES-2"]! * (1 - AUSLAND_TOPF_BREMSE), 1);
  });
});

describe("ausland-buchung: Jahresabschluss", () => {
  const r = zufall(11);
  const pool: SpielerMw[] = Array.from({ length: 2400 }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
  const mwVon = new Map(pool.map((s) => [s.id, s.mw] as const));
  const welt0 = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool, unserBestes6: 300, saison: 0, seed: "b", bremse: "neu" });
  const frei = (w: typeof welt0): SpielerMw[] => {
    const belegt = new Set(w.teams.flatMap((t) => t.spieler.map((v) => v.p)));
    return pool.filter((s) => !belegt.has(s.id));
  };
  const lauf = (buchung: "alt" | "neu") => {
    let w = welt0;
    for (let saison = 1; saison <= 3; saison += 1)
      w = schattenJahresabschluss({ welt: w, stamm: SCHATTEN_STAMM, mwVon: (id) => mwVon.get(id), freiePool: frei(w), besetzt: new Set(), unserBestes6: 300, faktor: 1, saison, seed: "b", geldKreislauf: "neu", bremse: "neu", buchung }).welt;
    return w;
  };

  it("neu: deterministisch, kein Spieler doppelt, Topf im Spielstand, Kader im Rahmen", () => {
    const a = lauf("neu");
    expect(JSON.stringify(a)).toBe(JSON.stringify(lauf("neu")));
    const ids = a.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(a.topf ?? {}).sort()).toEqual(["AUR-1", "AUR-2", "BRU-1", "BRU-2", "SOL-1", "SOL-2", "VES-1", "VES-2"]);
    for (const t of a.teams) expect(t.spieler.length).toBeLessThanOrEqual(16);
  });

  it("alt: kein Topf im Spielstand (Rueckweg rechnet wie vorher)", () => {
    expect(lauf("alt").topf).toBeUndefined();
  });
});
