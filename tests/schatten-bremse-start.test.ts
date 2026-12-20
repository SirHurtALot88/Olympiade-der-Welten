import { describe, expect, it } from "vitest";
import { erzeugeSchattenWelt, kappeVon, schattenJahresabschluss, schattenGuteFreieAmFenster, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { GUT_MW, KADER_MAX_NEU, KADER_ZIEL_NEU } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM, freieNach, legeSchattenWeltBeiStart } from "@/lib/schatten/schatten-spielstand";

/** Freier Pool in der Verteilung des echten Abbilds vor der Welt (Marktwert-Klassen 0-10 bis 70+, ohne die Spieler unserer 40 Teams). */
function pool(): SpielerMw[] {
  const r = zufall(7);
  const klassen: Array<[number, number, number]> = [[0, 10, 139], [10, 20, 591], [20, 30, 723], [30, 40, 460], [40, 50, 279], [50, 60, 132], [60, 70, 66], [70, 100, 58]];
  const liste: SpielerMw[] = [];
  for (const [von, bis, n] of klassen) for (let i = 0; i < n; i += 1) liste.push({ id: `p${liste.length}`, mw: Math.round((von + (bis - von) * r()) * 10) / 10 + 2.5 * (von === 0 ? 1 : 0) });
  return liste;
}
const BEZUG = 300;

describe("Schatten-Welt: Geld als Bremse (Stempel schattenBremse)", () => {
  it("neu: keine Kappe, Zielkader nach Kontinent, Freie nur aus der Masse darunter", () => {
    const p = pool();
    const w = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 0, seed: "b", bremse: "neu" });
    const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
    expect(kappeVon(SCHATTEN_STAMM[0]!, BEZUG, "neu")).toBe(Number.POSITIVE_INFINITY);
    expect(kappeVon(SCHATTEN_STAMM[0]!, BEZUG)).toBeLessThan(Number.POSITIVE_INFINITY);
    for (const t of w.teams) {
      expect(t.spieler.length).toBeLessThanOrEqual(KADER_ZIEL_NEU[t.k]);
      expect(stammVon.has(t.id)).toBe(true);
    }
    const vergeben = new Set(w.teams.flatMap((t) => t.spieler.map((v) => v.p)));
    expect(p.filter((s) => s.mw >= GUT_MW && !vergeben.has(s.id)).length).toBeLessThanOrEqual(3);
    // Vertraege laufen ab Saison 1 (Welt entsteht "nach Saison 0").
    for (const t of w.teams) for (const v of t.spieler) expect(v.e).toBeGreaterThanOrEqual(1);
    expect(w.letzterAbschluss).toBe(0);
  });

  it("alt: bit-gleich zur bisherigen Erstverteilung (ohne bremse-Angabe)", () => {
    const p = pool();
    const a = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 1, seed: "b" });
    const b = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 1, seed: "b", bremse: "alt" });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("neu: nach dem Jahresabschluss bleibt kein guter Spieler frei, und kein Klub ueberschreitet den Hoechstkader", () => {
    const p = pool();
    const mwMap = new Map(p.map((s) => [s.id, s.mw] as const));
    let welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 0, seed: "b", bremse: "neu" });
    for (let saison = 1; saison <= 3; saison += 1) {
      const besetzt = new Set(welt.teams.flatMap((t) => t.spieler.map((v) => v.p)));
      const frei = p.filter((s) => !besetzt.has(s.id));
      const erg = schattenJahresabschluss({ welt, stamm: SCHATTEN_STAMM, mwVon: (id) => mwMap.get(id), freiePool: frei, besetzt: new Set(), unserBestes6: BEZUG, faktor: 1, saison, seed: "b", bremse: "neu" });
      welt = erg.welt;
      const nachher = new Set(welt.teams.flatMap((t) => t.spieler.map((v) => v.p)));
      const gute = p.filter((s) => s.mw >= GUT_MW && !nachher.has(s.id));
      expect(gute.length).toBeLessThanOrEqual(3);
      for (const t of welt.teams) expect(t.spieler.length).toBeLessThanOrEqual(KADER_MAX_NEU);
    }
  });

  it("schattenGuteFreieAmFenster: ohne neu dieselbe Welt, mit neu findet ein guter Freier einen Klub", () => {
    const p = pool();
    const w = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 0, seed: "b", bremse: "neu" });
    const klub = w.teams.find((t) => t.spieler.length > 8)!;
    const star = klub.spieler.reduce((a, b) => ((p.find((s) => s.id === b.p)?.mw ?? 0) > (p.find((s) => s.id === a.p)?.mw ?? 0) ? b : a));
    const ohne = { ...w, teams: w.teams.map((t) => (t.id === klub.id ? { ...t, spieler: t.spieler.filter((v) => v.p !== star.p) } : t)) };
    const mwMap = new Map(p.map((s) => [s.id, s.mw] as const));
    const eingabe = { welt: ohne, stamm: SCHATTEN_STAMM, mwVon: (id: string) => mwMap.get(id), freiePool: freieNach({ players: p.map((s) => ({ id: s.id, marketValue: s.mw })) as never, rosters: [] }, ohne), saison: 1, kennung: "1:ende", seed: "b" };
    expect(schattenGuteFreieAmFenster({ ...eingabe, bremse: "alt" })).toBe(ohne);
    const neu = schattenGuteFreieAmFenster({ ...eingabe, bremse: "neu" });
    expect(neu.teams.flatMap((t) => t.spieler.map((v) => v.p))).toContain(star.p);
  });
});

describe("Schatten-Welt beim Spielstart", () => {
  function start(extra: object = {}, matchdayResults: unknown[] = []) {
    const r = zufall(3);
    const players = Array.from({ length: 2900 }, (_, i) => ({ id: `p${i}`, marketValue: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
    const nachMw = [...players].sort((a, b) => b.marketValue - a.marketValue);
    const rosters = [] as Array<{ teamId: string; playerId: string }>;
    for (let i = 0; i < 40 * 14; i += 1) rosters.push({ teamId: `T${i % 40}`, playerId: nachMw[i * 2]!.id });
    const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] };
    return {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["md-1"] },
      seasonState: { seasonId: "season-1", matchdayResults, schattenWelt: stempel, schattenBremse: stempel, ...extra },
      teams: Array.from({ length: 40 }, (_, i) => ({ teamId: `T${i}` })),
      players,
      rosters,
    } as never as Parameters<typeof legeSchattenWeltBeiStart>[0];
  }

  it("legt die Welt nach dem fertigen Draft an, nie vorher", () => {
    expect(legeSchattenWeltBeiStart(start({ ligaDraft: { status: "laeuft" } })).schattenWelt).toBeUndefined();
    expect(legeSchattenWeltBeiStart(start({ leagueSetupStatus: "in_progress" })).schattenWelt).toBeUndefined();
    const gs = legeSchattenWeltBeiStart(start({ ligaDraft: { status: "fertig" } }));
    expect(gs.schattenWelt?.teams).toHaveLength(160);
    expect(gs.schattenWelt?.letzterAbschluss).toBe(0);
    expect(legeSchattenWeltBeiStart(gs)).toBe(gs);
  });

  it("nicht nach dem ersten gebuchten Spieltag, nicht in Saison 2, nicht im Manager-Modus, nicht mit Rueckweg", () => {
    expect(legeSchattenWeltBeiStart(start({}, [{ seasonId: "season-1", matchdayId: "md-1" }])).schattenWelt).toBeUndefined();
    const s2 = start();
    expect(legeSchattenWeltBeiStart({ ...s2, season: { id: "season-2" } as never }).schattenWelt).toBeUndefined();
    expect(legeSchattenWeltBeiStart({ ...start(), scenarioMeta: { gameMode: "manager" } as never }).schattenWelt).toBeUndefined();
    const alt = start();
    const aus = { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] };
    expect(legeSchattenWeltBeiStart({ ...alt, seasonState: { ...alt.seasonState, schattenWelt: aus } as never }).schattenWelt).toBeUndefined();
  });
});
