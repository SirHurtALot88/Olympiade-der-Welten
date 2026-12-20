import { describe, expect, it } from "vitest";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { erzeugeSchattenWelt, zufall } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { WERTUNG_PP_MAX, WERTUNG_PP_ZIEL_P50, WERTUNG_PP_ZIEL_P90 } from "@/lib/schatten/schatten-parameter";
import { plaetzeAusTabelle, ppAusLeistung, referenzUnsererLiga, verhaeltnisVon } from "@/lib/schatten/schatten-wertung";
import { schattenErgebnisse, schattenSpielerPp, schattenTabelle, schattenWertungNachSpieltag } from "@/lib/schatten/schatten-wertung-spielstand";

const DISZIPLINEN = ["spurt", "i-spy", "battlefield", "staffel", "time-trial", "tennis"];
const SLOTS = [2, 5, 3, 4, 6, 3];

/** Kleiner Spielstand: 40 eigene Teams mit je 12 Spielern, ein freier Pool, daraus die Welt; 3 Spieltage mit je zwei Disziplinen. */
function spielstand(opts: { stempel?: "alt" | "neu"; welt?: boolean } = {}): GameState {
  const r = zufall(11);
  const players: Player[] = [];
  const neu = (): string => {
    const id = `sp${players.length}`;
    const basis = 20 + 60 * r();
    players.push({
      id,
      name: id,
      marketValue: Math.round(basis * 10) / 10,
      rating: basis,
      disciplineRatings: Object.fromEntries(DISZIPLINEN.map((d) => [d, Math.max(5, Math.min(99, basis + (r() - 0.5) * 20))])),
    } as unknown as Player);
    return id;
  };
  const rosters = Array.from({ length: 40 }, (_, t) => Array.from({ length: 12 }, () => neu()).map((playerId) => ({ teamId: `T${t}`, playerId }))).flat();
  const pool = Array.from({ length: 2600 }, () => neu()).map((id) => ({ id, mw: players.find((p) => p.id === id)!.marketValue }));
  const matchdayIds = ["md-1", "md-2", "md-3"];
  const gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds },
    teams: Array.from({ length: 40 }, (_, t) => ({ teamId: `T${t}` })),
    players,
    rosters,
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      schattenWertung: { seasonId: "season-1", wechsel: [{ ab: null, format: opts.stempel ?? "neu" }] },
      disciplineSchedule: matchdayIds.map((matchdayId, i) => ({
        matchdayId,
        matchdayIndex: i + 1,
        discipline1: { disciplineId: DISZIPLINEN[i * 2]!, playerCount: SLOTS[i * 2]! },
        discipline2: { disciplineId: DISZIPLINEN[i * 2 + 1]!, playerCount: SLOTS[i * 2 + 1]! },
      })),
    },
    schattenWelt: opts.welt === false ? undefined : erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool, unserBestes6: 300, saison: 0, seed: "w", bremse: "neu" }),
  } as unknown as GameState;
  return gs;
}

describe("Schnell-Wertung der Auslandsklubs: Bausteine", () => {
  it("PP-Kurve: Median der Leistung = 1,1 PP, p90 = 4,2 PP, nie ueber 5, nie negativ", () => {
    const anker = { p50: 50, p90: 72 };
    expect(ppAusLeistung(50, anker)).toBeCloseTo(WERTUNG_PP_ZIEL_P50, 1);
    expect(ppAusLeistung(72, anker)).toBeCloseTo(WERTUNG_PP_ZIEL_P90, 1);
    expect(ppAusLeistung(1000, anker)).toBe(WERTUNG_PP_MAX);
    expect(ppAusLeistung(0, anker)).toBe(0);
    expect(ppAusLeistung(60, null)).toBe(0);
    expect(ppAusLeistung(60, { p50: 70, p90: 60 })).toBe(0);
  });

  it("Verhaeltnis: gerundet, hoechstens +-10, gleich = 0, spiegelbildlich", () => {
    expect(verhaeltnisVon(100, 100)).toBe(0);
    expect(verhaeltnisVon(100, 101)).toBe(0);
    expect(verhaeltnisVon(200, 10)).toBe(10);
    expect(verhaeltnisVon(10, 200)).toBe(-10);
    expect(verhaeltnisVon(120, 100)).toBe(-verhaeltnisVon(100, 120));
    expect(verhaeltnisVon(0, 0)).toBe(0);
  });

  it("Anker unserer Liga: deterministisch, p90 ueber dem Median", () => {
    const eignung = (id: string) => Number(id.slice(1));
    const teams = Array.from({ length: 40 }, (_, t) => Array.from({ length: 10 }, (_, i) => `p${20 + ((t * 7 + i * 5) % 70)}`));
    const dis = [{ id: "a", slots: 3, siegPunkte: 2 }, { id: "b", slots: 5, siegPunkte: 3 }];
    const a = referenzUnsererLiga(teams, dis, eignung, "s");
    const b = referenzUnsererLiga(teams, dis, eignung, "s");
    expect(a).toEqual(b);
    for (const x of a) expect(x!.p90).toBeGreaterThan(x!.p50);
  });

  it("Plaetze: je Liga 1 bis 20, Punkte vor Verhaeltnis vor Stammreihenfolge", () => {
    const tabelle = SCHATTEN_STAMM.map((_, i) => [i % 7, 0, 0, 0, 0, i % 3]);
    const platz = plaetzeAusTabelle(tabelle, SCHATTEN_STAMM);
    const aur1 = SCHATTEN_STAMM.map((s, i) => ({ s, i })).filter(({ s }) => s.kontinent === "AUR" && s.ligaStufe === 1);
    expect(aur1.map(({ i }) => platz[i]).sort((x, y) => x! - y!)).toEqual(Array.from({ length: 20 }, (_, k) => k + 1));
    const meister = aur1.find(({ i }) => platz[i] === 1)!;
    expect(Math.max(...aur1.map(({ i }) => tabelle[i]![0]!))).toBe(tabelle[meister.i]![0]);
  });
});

describe("Schnell-Wertung der Auslandsklubs: im Spielstand", () => {
  it("ohne Welt, mit Stempel alt oder im Manager-Modus bleibt der Spielstand dieselbe Referenz", () => {
    const ohneWelt = spielstand({ welt: false });
    expect(schattenWertungNachSpieltag(ohneWelt, "md-1")).toBe(ohneWelt);
    const alt = spielstand({ stempel: "alt" });
    expect(schattenWertungNachSpieltag(alt, "md-1")).toBe(alt);
    const manager = { ...spielstand(), scenarioMeta: { gameMode: "manager" } } as unknown as GameState;
    expect(schattenWertungNachSpieltag(manager, "md-1")).toBe(manager);
    const unbekannt = spielstand();
    expect(schattenWertungNachSpieltag(unbekannt, "md-99")).toBe(unbekannt);
  });

  it("ein Spieltag: 80 Duelle je Disziplin, jeder Klub genau zwei, Punkte nach Siegpunkt-Regel, Summen stimmen", () => {
    const gs = schattenWertungNachSpieltag(spielstand(), "md-1");
    const w = gs.schattenWelt!.wertung!;
    expect(w.bisSpieltag).toBe(1);
    expect(w.duelle.length / 5).toBe(160);
    for (let i = 0; i < w.tabelle.length; i += 1) expect(w.tabelle[i]![1]! + w.tabelle[i]![2]! + w.tabelle[i]![3]! + w.tabelle[i]![4]!).toBe(2);
    // md-1: Spurt (2 Plaetze, Sieg = 2) und i-spy (5 Plaetze, Sieg = 3): je Duell vergeben die Punkte 2 (zwei Remis oder ein Sieg).
    for (const z of w.tabelle) expect(z[1]! * 3 + z[2]! * 2 + z[3]!).toBe(z[0]);
    const verhaeltnisSumme = w.tabelle.reduce((s, z) => s + z[5]!, 0);
    expect(verhaeltnisSumme).toBe(0);
    for (let i = 0; i < w.duelle.length; i += 5) expect(Math.abs(w.duelle[i + 4]!)).toBeLessThanOrEqual(10);
    // Siege mit 3 Punkten gibt es nur in der 5er-Disziplin (nr 1), nie im Spurt.
    for (let i = 0; i < w.duelle.length; i += 5) expect(w.duelle[i + 1]).toBeGreaterThanOrEqual(0);
    const ersterKlub = schattenErgebnisse(gs, SCHATTEN_STAMM[0]!.id);
    expect(ersterKlub.length).toBe(2);
    expect(new Set(ersterKlub.map((e) => e.disziplinNr))).toEqual(new Set([0, 1]));
  });

  it("idempotent je Spieltag, deterministisch, drei Spieltage summieren", () => {
    const start = spielstand();
    const eins = schattenWertungNachSpieltag(start, "md-1");
    expect(schattenWertungNachSpieltag(eins, "md-1")).toBe(eins);
    const nochmal = schattenWertungNachSpieltag(start, "md-1");
    expect(JSON.stringify(nochmal.schattenWelt!.wertung)).toBe(JSON.stringify(eins.schattenWelt!.wertung));
    let gs = eins;
    for (const id of ["md-2", "md-3"]) gs = schattenWertungNachSpieltag(gs, id);
    const w = gs.schattenWelt!.wertung!;
    expect(w.bisSpieltag).toBe(3);
    expect(w.duelle.length / 5).toBe(480);
    const tab = schattenTabelle(gs, "AUR", 1);
    expect(tab).toHaveLength(20);
    expect(tab[0]!.spiele).toBe(6);
    for (let i = 1; i < tab.length; i += 1) expect(tab[i - 1]!.punkte).toBeGreaterThanOrEqual(tab[i]!.punkte);
    expect(tab.map((z) => z.platz)).toEqual(Array.from({ length: 20 }, (_, k) => k + 1));
  });

  it("PP je Spieler: auf unserer Skala (0 bis 5), nur Spieler mit Einsatz, Summe passt zum Schnitt", () => {
    let gs = spielstand();
    for (const id of ["md-1", "md-2", "md-3"]) gs = schattenWertungNachSpieltag(gs, id);
    const w = gs.schattenWelt!.wertung!;
    expect(w.spieler.length).toBeGreaterThan(1000);
    for (const [id, summe, n, best] of w.spieler) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(6);
      expect(best).toBeLessThanOrEqual(WERTUNG_PP_MAX);
      expect(summe).toBeLessThanOrEqual(n * WERTUNG_PP_MAX + 0.01);
      const pp = schattenSpielerPp(gs, id)!;
      expect(pp.schnitt).toBeCloseTo(summe / n, 1);
    }
    const proEinsatz = w.spieler.reduce((a, z) => a + z[1], 0) / w.spieler.reduce((a, z) => a + z[2], 0);
    expect(proEinsatz).toBeGreaterThan(0.3);
    expect(proEinsatz).toBeLessThan(4);
    expect(schattenSpielerPp(gs, "gibt-es-nicht")).toBeNull();
  });

  it("neue Saison: alte Tabelle wird zu den Plaetzen der Vorsaison, die neue beginnt bei null", () => {
    let gs = spielstand();
    for (const id of ["md-1", "md-2"]) gs = schattenWertungNachSpieltag(gs, id);
    const naechste = {
      ...gs,
      season: { ...gs.season, id: "season-2" },
      seasonState: { ...gs.seasonState, seasonId: "season-2", schattenWertung: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] } },
    } as unknown as GameState;
    const neu = schattenWertungNachSpieltag(naechste, "md-1");
    const w = neu.schattenWelt!.wertung!;
    expect(w.saison).toBe(2);
    expect(w.bisSpieltag).toBe(1);
    expect(w.vorsaison?.saison).toBe(1);
    expect(w.vorsaison!.platz).toHaveLength(SCHATTEN_STAMM.length);
    expect(w.duelle.length / 5).toBe(160);
    const tab = schattenTabelle(neu, "SOL", 2);
    expect(tab[0]!.platzVorsaison).toBeGreaterThanOrEqual(1);
    expect(tab[0]!.spiele).toBe(2);
  });

  it("die Welt ohne Wertung (alter Stand) liest sich leer, nicht kaputt", () => {
    const gs = spielstand();
    expect(schattenTabelle(gs, "AUR", 1)).toEqual([]);
    expect(schattenErgebnisse(gs, "AUR-1-01")).toEqual([]);
    expect(schattenSpielerPp(gs, "sp1")).toBeNull();
  });
});
