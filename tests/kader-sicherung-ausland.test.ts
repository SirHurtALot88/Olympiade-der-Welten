import { describe, expect, it } from "vitest";
import { pruefeKauf } from "@/lib/schatten/auslands-kern";
import { sichereAuslandsKader } from "@/lib/schatten/schatten-kader-sicherung";
import { gehaltZiel, mitLohnKurve, schattenJahresabschluss } from "@/lib/schatten/schatten-kern";
import { bedieneKredite, schattenJahresRaten, schattenRestschuld } from "@/lib/schatten/schatten-kredit";
import { mitAuslandsKaderSicherung, SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenTeam, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

/** Ein Klub mit n Spielern gleicher Staerke `mw`; Kennungen `<id>-<i>`. */
function klub(id: string, n: number, mw: number, mws: Map<string, number>, kasse: number, e = 9, g?: number): SchattenTeam {
  const k = id.slice(0, 3) as SchattenTeam["k"];
  const spieler = Array.from({ length: n }, (_, i) => {
    const p = `${id}-${i}`;
    mws.set(p, mw);
    return { p, g: g ?? gehaltZiel(mw, k), e };
  });
  return { id, k, liga: 1, kasse, spieler };
}

const welt = (teams: SchattenTeam[]): SchattenWeltDaten => ({ version: 1, angelegtNach: 0, letzterAbschluss: 0, teams, verlauf: [] });
const stamm = SCHATTEN_STAMM;
const freie = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `frei-${i}`, mw: 10 + i }));

describe("Kadersicherung im Ausland: Auffuellen", () => {
  it("fuellt auf 12 mit den guenstigsten Vertragslosen, auch ohne Geld, und leiht den Fehlbetrag zu Bankkonditionen", () => {
    const mws = new Map<string, number>();
    const t = klub("BRU-2-01", 8, 20, mws, 0);
    const r = sichereAuslandsKader({ welt: welt([t]), stamm, mwVon: (id) => mws.get(id), freiePool: freie(30), saison: 1, kennung: "1:ende", seed: "t" });
    const neu = r.welt.teams[0]!;
    expect(neu.spieler).toHaveLength(12);
    expect(neu.spieler.slice(8).map((v) => v.p)).toEqual(["frei-0", "frei-1", "frei-2", "frei-3"]);
    expect(r.verpflichtet).toBe(4);
    expect(neu.kasse).toBeGreaterThanOrEqual(0);
    expect(neu.kredite).toHaveLength(1);
    const kredit = neu.kredite![0]!;
    expect(kredit.raten).toBe(4);
    expect(kredit.zins).toBeCloseTo(0.148, 4);
    expect(kredit.rest).toBe(r.kredite[0]!.betrag);
    expect(kredit.rate).toBeGreaterThan(kredit.rest / 4);
    // Ausgangswelt unveraendert (rein).
    expect(t.spieler).toHaveLength(8);
  });

  it("wer Geld hat, zahlt aus der Kasse; ab 12 passiert nichts", () => {
    const mws = new Map<string, number>();
    const reich = klub("AUR-1-01", 11, 20, mws, 500);
    const voll = klub("AUR-1-02", 12, 20, mws, 5);
    const r = sichereAuslandsKader({ welt: welt([reich, voll]), stamm, mwVon: (id) => mws.get(id), freiePool: freie(30), saison: 1, kennung: "1:ende", seed: "t" });
    expect(r.welt.teams[0]!.spieler).toHaveLength(12);
    expect(r.welt.teams[0]!.kredite).toBeUndefined();
    expect(r.welt.teams[1]).toEqual(voll);
  });

  it("die Raten werden aus der Kasse bezahlt, nach vier Jahren ist der Kredit weg", () => {
    const team: SchattenTeam = { id: "BRU-2-01", k: "BRU", liga: 2, kasse: 100, spieler: [], kredite: [{ rest: 20, zins: 0.148, rate: 7, raten: 4 }] };
    let gezahlt = 0;
    for (let jahr = 0; jahr < 4; jahr += 1) {
      const vorher = team.kasse;
      bedieneKredite(team);
      gezahlt += vorher - team.kasse;
    }
    expect(team.kredite).toBeUndefined();
    expect(schattenRestschuld(team)).toBe(0);
    expect(gezahlt).toBeGreaterThan(20);
    expect(gezahlt).toBeLessThan(30);
  });

  it("ohne Stempel kaderSicherung bleibt die Welt, wie sie ist", () => {
    const mws = new Map<string, number>();
    const w = welt([klub("BRU-2-01", 8, 20, mws, 0)]);
    const gameState = { seasonState: {}, season: { id: "season-1" }, players: [], rosters: [], teams: [] } as never;
    expect(mitAuslandsKaderSicherung(gameState, w, "ende", 1)).toBe(w);
  });
});

describe("Kadersicherung im Ausland: Verlaengern und Kaufgeld", () => {
  /** 12 auslaufende Vertraege, deren Gehaelter weit ueber den Einnahmen liegen wuerden (Sperre ohne die Regel). */
  function verlaengerungen(sicherung: boolean) {
    const mws = new Map<string, number>();
    const t = klub("AUR-1-01", 14, 90, mws, 2000, 1);
    return mitLohnKurve(
      (mw) => mw,
      () => schattenJahresabschluss({ welt: welt([t]), stamm, mwVon: (id) => mws.get(id), freiePool: [], besetzt: new Set(), unserBestes6: 300, faktor: 1, saison: 1, seed: "t", bremse: "neu" }),
      false,
      true,
      false,
      false,
      false,
      false,
      false,
      sicherung,
    ).verlaengert;
  }

  it("die Gehaltsgrenze sperrt das Verlaengern mit der Regel nicht mehr", () => {
    expect(verlaengerungen(true)).toBeGreaterThan(verlaengerungen(false));
  });

  it("Kreditraten und Unterhalt gehen vom Kaufgeld ab, ohne die Regel nicht", () => {
    const mws = new Map<string, number>();
    const basis = klub("AUR-1-02", 10, 10, mws, 60);
    const t: SchattenTeam = { ...basis, kredite: [{ rest: 200, zins: 0.148, rate: 70, raten: 4 }] };
    expect(schattenJahresRaten(t)).toBe(70);
    const s = { id: t.id, kontinent: t.k, ligaStufe: 1 as const, ruf: 50 };
    const pruefe = (sicherung: boolean) =>
      mitLohnKurve(null, () => pruefeKauf({ team: t, stamm: s, mw: 12, preis: 20, mwVon: (id) => mws.get(id), unserBestes6: 300 }), false, false, false, false, false, false, false, sicherung);
    expect(pruefe(false).ok).toBe(true);
    expect(pruefe(true)).toEqual({ ok: false, grund: "kasse" });
  });
});
