import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ereignisseDesSpieltags, leistungVon, leistungswertFuer, marktwertFuer, marktwertZerlegungFuer, saisonAnteil, schreibeMarktwertBuchFort } from "@/lib/marktwert/marktwert-spielstand";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";

const ATTR = ["power", "health", "stamina", "speed", "dexterity", "awareness", "intelligence", "determination", "will", "charisma", "spirit", "torment"];

function spieler(id: string, wert: number, mw: number, extra: Record<string, unknown> = {}) {
  return { id, name: id, marketValue: mw, attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, wert])), ...extra };
}

function spielstand(neu: boolean, gewertet: string[] = []) {
  const id = "season-1";
  // 40 Spieler mit steigender Staerke; Spieler "alt" 35 Jahre, "jung" 19 Jahre mit Luft nach oben, "mitte" 26 Jahre.
  const liste = Array.from({ length: 40 }, (_, i) => spieler(`p${i}`, 30 + i, 5 + i * 1.2));
  liste.push(spieler("alt", 60, 30), spieler("jung", 60, 30), spieler("mitte", 60, 30));
  const lebenslauf = (playerId: string, alter: number) => ({ playerId, alterBasis: alter, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 33, abbauTempo: 0.045, karriereEnde: 38, leben: 1 });
  let gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id, totalMatchdays: 10, matchdayIds: Array.from({ length: 10 }, (_, i) => `${id}-md-${i + 1}`) },
    seasonState: {
      seasonId: id,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: id, matchdayId })),
      alterRegel: { seasonId: id, wechsel: [{ ab: null, format: "neu" }] },
    },
    players: liste,
    rosters: [],
    playerLifecycle: [...liste.map((p, i) => lebenslauf(p.id, 24 + (i % 5))), lebenslauf("alt", 35), lebenslauf("jung", 19), lebenslauf("mitte", 26)],
    playerPotential: [{ playerId: "jung", hiddenPotentialScore: 85, potentialBand: "high", confidence: 1, source: "generated" }],
  } as never as { seasonState: Record<string, unknown> } & Record<string, unknown>;
  if (neu) gs = stempleMarktwertModellNeuesSpiel(gs as never) as never;
  return gs as never;
}

const ENV = ["OLY_MARKTWERT", "NEXT_PUBLIC_OLY_MARKTWERT"] as const;
const gemerkt: Record<string, string | undefined> = {};

describe("marktwertFuer / Fortschreibung", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("alter Stempel (laufender Spielstand): der Marktwert ist der Leistungswert", () => {
    const gs = spielstand(false) as never as { players: Array<{ id: string; marketValue: number }> };
    for (const p of gs.players) expect(marktwertFuer(gs as never, p as never)).toBe(p.marketValue);
    expect(schreibeMarktwertBuchFort(gs as never, "season-1-md-1")).toBe(gs);
  });

  it("Verlauf je Spieltag: nur Kaderspieler, eine Stelle, alter Spielstand ohne Verlauf laedt, neue Saison beginnt neu", () => {
    const basis = spielstand(true) as never as { rosters: unknown[]; season: { id: string }; seasonState: { marktwertBuch?: Record<string, unknown> } };
    let gs = { ...basis, rosters: [{ playerId: "mitte", teamId: "t1" }] } as never as typeof basis;
    gs = schreibeMarktwertBuchFort(gs as never, "season-1-md-1") as never;
    // Alter Spielstand: Buch ohne `tage`/`verlauf` (wie vor dem 25.12.).
    delete gs.seasonState.marktwertBuch!.tage;
    delete gs.seasonState.marktwertBuch!.verlauf;
    gs = schreibeMarktwertBuchFort(gs as never, "season-1-md-2") as never;
    gs = schreibeMarktwertBuchFort(gs as never, "season-1-md-3") as never;
    const buch = gs.seasonState.marktwertBuch as { tage: number[]; verlauf: Record<string, number[]>; werte: Record<string, number[]> };
    expect(buch.tage).toEqual([2, 3]);
    expect(Object.keys(buch.verlauf)).toEqual(["mitte"]);
    expect(buch.verlauf.mitte).toHaveLength(2);
    expect(buch.verlauf.mitte![1]).toBe(Math.round(buch.werte.mitte![0]! * 10) / 10);
    const neu = schreibeMarktwertBuchFort({ ...gs, season: { ...gs.season, id: "season-2" } } as never, "season-2-md-1") as never as typeof gs;
    const buch2 = neu.seasonState.marktwertBuch as { tage: number[]; verlauf: Record<string, number[]> };
    expect(buch2.tage).toEqual([1]);
    expect(buch2.verlauf.mitte).toHaveLength(1);
  });

  it("neu: Ziel ohne Buch; Alter drueckt, Jugend mit Luft hebt, Anker 26 Jahre bleibt bei etwa dem Leistungswert", () => {
    const gs = spielstand(true) as never as { players: Array<{ id: string; marketValue: number }> };
    const von = (id: string) => gs.players.find((p) => p.id === id)!;
    const alt = marktwertFuer(gs as never, von("alt") as never);
    const jung = marktwertFuer(gs as never, von("jung") as never);
    const mitte = marktwertFuer(gs as never, von("mitte") as never);
    expect(mitte).toBeGreaterThan(29);
    expect(mitte).toBeLessThan(31);
    expect(alt).toBeLessThan(mitte * 0.9);
    expect(alt).toBeGreaterThan(mitte * 0.7);
    expect(jung).toBeGreaterThan(mitte);
    expect(jung).toBeLessThan(mitte * 1.4);
  });

  it("Gehalt-Wächter: der Leistungswert bleibt der Spielstand-Wert, auch im neuen Modell", () => {
    const gs = spielstand(true) as never as { players: Array<{ id: string; marketValue: number }> };
    const alt = gs.players.find((p) => p.id === "alt")!;
    expect(leistungswertFuer(alt as never)).toBe(30);
    expect(marktwertFuer(gs as never, alt as never)).not.toBe(30);
  });

  it("Fortschreibung: einmal je Spieltag, idempotent, geht 20 % auf den Zielwert zu, Alter gleitet", () => {
    const gs0 = spielstand(true) as never as { players: Array<{ id: string; marketValue: number }> };
    const gs1 = schreibeMarktwertBuchFort(gs0 as never, "season-1-md-1") as never as { seasonState: { marktwertBuch: { tag: number; werte: Record<string, number[]> } } };
    expect(gs1.seasonState.marktwertBuch.tag).toBe(1);
    expect(schreibeMarktwertBuchFort(gs1 as never, "season-1-md-1")).toBe(gs1);
    // erster Spieltag: Buch startet auf dem Zielwert
    const z = gs1.seasonState.marktwertBuch.werte["alt"]!;
    expect(z[0]).toBeCloseTo(z[1]!, 1);
    // zweiter Spieltag: Zielwert faellt wegen gleitendem Alter minimal; gezeigter Wert folgt gedaempft
    const gs2 = schreibeMarktwertBuchFort({ ...gs1, seasonState: { ...gs1.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never, "season-1-md-2") as never as typeof gs1;
    expect(gs2.seasonState.marktwertBuch.tag).toBe(2);
    expect(gs2.seasonState.marktwertBuch.werte["alt"]![0]).toBeLessThanOrEqual(z[0]! + 1e-9);
  });

  it("Ereignis (Sprung): der gezeigte Wert geht die Haelfte der Luecke, nicht 20 %", () => {
    const gs0 = spielstand(true) as never as { players: Array<{ id: string; marketValue: number }>; seasonState: Record<string, unknown> };
    const gs1 = schreibeMarktwertBuchFort(gs0 as never, "season-1-md-1") as never as { players: unknown[]; seasonState: { marktwertBuch: { werte: Record<string, number[]> } } };
    // Leistungswert von "mitte" um 10 % hoeher (unter der Sprung-Schwelle 15 %)
    const hoch = { ...gs1, players: (gs1.players as Array<{ id: string; marketValue: number }>).map((p) => (p.id === "mitte" ? { ...p, marketValue: p.marketValue * 1.1 } : p)) } as never;
    const normal = schreibeMarktwertBuchFort(hoch, "season-1-md-2") as never as typeof gs1;
    const sprung = schreibeMarktwertBuchFort(hoch, "season-1-md-2", new Set(["mitte"])) as never as typeof gs1;
    const start = gs1.seasonState.marktwertBuch.werte["mitte"]![0]!;
    const ziel = normal.seasonState.marktwertBuch.werte["mitte"]![1]!;
    expect((normal.seasonState.marktwertBuch.werte["mitte"]![0]! - start) / (ziel - start)).toBeCloseTo(0.2, 1);
    expect((sprung.seasonState.marktwertBuch.werte["mitte"]![0]! - start) / (ziel - start)).toBeCloseTo(0.5, 1);
  });

  it("Ein Ziel, das mehr als 15 % abweicht (Talentsprung, Einbruch), zaehlt selbst als Ereignis", () => {
    const gs1 = schreibeMarktwertBuchFort(spielstand(true) as never, "season-1-md-1") as never as { players: Array<{ id: string; marketValue: number }>; seasonState: { marktwertBuch: { werte: Record<string, number[]> } } };
    const hoch = { ...gs1, players: gs1.players.map((p) => (p.id === "mitte" ? { ...p, marketValue: p.marketValue * 2 } : p)) } as never;
    const nach = schreibeMarktwertBuchFort(hoch, "season-1-md-2") as never as typeof gs1;
    const start = gs1.seasonState.marktwertBuch.werte["mitte"]![0]!;
    const ziel = nach.seasonState.marktwertBuch.werte["mitte"]![1]!;
    expect((nach.seasonState.marktwertBuch.werte["mitte"]![0]! - start) / (ziel - start)).toBeCloseTo(0.5, 1);
  });

  it("Ereignisse des Spieltags: Wechsel und schwere Verletzung ja, leichte Verletzung und fremder Spieltag nein", () => {
    const md = "season-2-matchday-3";
    const verletzung = (playerId: string, matchdayId: string, dauer: number) => ({ playerId, seasonId: "season-2", matchdayId, result: "injured", unavailableForMatchdays: dauer });
    const stand = (format: "alt" | "neu") => ({
      season: { id: "season-2" },
      transferHistory: [
        { playerId: "wechsler", matchdayId: md, transferType: "buy" },
        { playerId: "anderer-tag", matchdayId: "season-2-matchday-2", transferType: "buy" },
        { playerId: "ende", matchdayId: md, transferType: "contract_exit" },
      ],
      seasonState: {
        seasonId: "season-2",
        marktwertVerletzung: { seasonId: "season-2", wechsel: [{ ab: null, format }], ursprung: "neu" },
        injuryEvents: [verletzung("schwer", md, 3), verletzung("leicht", md, 1), verletzung("alt-verletzt", "season-2-matchday-1", 4)],
      },
    });
    process.env.OLY_MARKTWERT_VERLETZUNG = "neu";
    expect([...ereignisseDesSpieltags(stand("neu") as never, md)].sort()).toEqual(["schwer", "wechsler"]);
    expect([...ereignisseDesSpieltags(stand("alt") as never, md)]).toEqual(["wechsler"]);
    delete process.env.OLY_MARKTWERT_VERLETZUNG;
  });

  it("Notbremse alt-sofort: Leistungswert, das Buch bleibt stehen", () => {
    const gs = schreibeMarktwertBuchFort(spielstand(true) as never, "season-1-md-1") as never as { players: Array<{ id: string; marketValue: number }> };
    process.env.OLY_MARKTWERT = "alt-sofort";
    const p = gs.players.find((x) => x.id === "alt")!;
    expect(marktwertFuer(gs as never, p as never)).toBe(30);
  });

  it("Saisonanteil und Leistung", () => {
    expect(saisonAnteil(spielstand(true) as never)).toBe(0);
    expect(saisonAnteil(spielstand(true, ["season-1-md-1", "season-1-md-2"]) as never)).toBeCloseTo(0.2, 10);
    expect(leistungVon({ seasonTrainingAccumulator: null } as never, "season-1")).toBe(0);
    const akku = { seasonId: "season-1", verlauf: [{ m: "a", s: "t", y: { x: 1.5 } }, { m: "b", s: "t", y: { x: 3 } }, { m: "c", s: "v" }] };
    expect(leistungVon({ seasonTrainingAccumulator: akku } as never, "season-1")).toBeCloseTo(1.125, 10);
    expect(leistungVon({ seasonTrainingAccumulator: akku } as never, "season-2")).toBe(0);
  });

  it("Zerlegung: Faktoren mal Leistungswert ergeben das Ziel", () => {
    const gs = spielstand(true) as never as { players: Array<{ id: string; marketValue: number }> };
    const z = marktwertZerlegungFuer(gs as never, gs.players.find((p) => p.id === "jung") as never);
    expect(z.ziel).toBeCloseTo(z.lw * z.zukunft * z.leistung * z.ruf, 8);
    expect(z.alter).toBe(19);
    expect(z.staerke).toBeGreaterThan(0);
  });
});
