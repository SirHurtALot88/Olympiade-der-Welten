import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { ligageldFuer, stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import {
  LIGAGELD_WERTUNG_GEWICHTE,
  ligageldGesamt,
  ligageldGesamtPlatz,
  ligageldWertungsRaenge,
  ligageldWertungsZahl,
} from "@/lib/sponsors/ligageld-modell";
import { ligageldAktiv, ligageldLaufendAktiv, ligageldLaufendJahr, ligageldPlanungsJahr, ligageldTeam, ligageldVorjahreRang, ligageldWertungAktiv, ligageldWertungsRang } from "@/lib/sponsors/ligageld-spielstand";
import { ligageldPreisgeldZeile } from "@/lib/sponsors/sponsor-topf-buchung";

vi.setConfig({ testTimeout: 240_000 });

describe("ligageld wertung: reine Rechnung (Bundesliga pur)", () => {
  it("Gewichte 5:4:3:2:1, juengste Saison zuerst", () => {
    expect([...LIGAGELD_WERTUNG_GEWICHTE]).toEqual([5, 4, 3, 2, 1]);
    // (5*1 + 4*3) / 9 = 17/9
    expect(ligageldWertungsZahl([1, 3])).toBeCloseTo(17 / 9, 9);
    // Das Alter der Saison zaehlt, nicht die Reihenfolge der vorhandenen: fehlende Saison auslassen
    expect(ligageldWertungsZahl([null, 4, undefined, 2])).toBeCloseTo((4 * 4 + 2 * 2) / 6, 9);
    expect(ligageldWertungsZahl([])).toBeNull();
    expect(ligageldWertungsZahl([null, undefined])).toBeNull();
  });

  it("nur fuenf Saisons zaehlen", () => {
    expect(ligageldWertungsZahl([10, 10, 10, 10, 10, 1])).toBeCloseTo(10, 9);
  });

  it("Gesamtplatz: Liga 2 zaehlt Groesse der Liga 1 plus Platz", () => {
    expect(ligageldGesamtPlatz(1, 5, 20)).toBe(5);
    expect(ligageldGesamtPlatz(2, 1, 20)).toBe(21);
    expect(ligageldGesamtPlatz(2, 20, 20)).toBe(40);
    expect(ligageldGesamtPlatz(1, null, 20)).toBeNull();
    expect(ligageldGesamtPlatz(1, 0, 20)).toBeNull();
    expect(ligageldGesamtPlatz(1, Number.NaN, 20)).toBeNull();
  });

  it("Raenge: kleiner = besser, Gleichstand teilt den Mittelwert, Summe n(n+1)/2", () => {
    const r = ligageldWertungsRaenge(new Map([["a", 3], ["b", 1], ["c", 3], ["d", 10]]));
    expect(r.get("b")).toBe(1);
    expect(r.get("a")).toBe(2.5);
    expect(r.get("c")).toBe(2.5);
    expect(r.get("d")).toBe(4);
    expect([...r.values()].reduce((a, b) => a + b, 0)).toBe(10);
  });

  it("ohne Wertung (erste Saison) steht jeder auf der Ligamitte, ein Neuer ohne Wertung zaehlt wie der Durchschnitt", () => {
    const alle = ligageldWertungsRaenge(new Map<string, number | null>([["a", null], ["b", null], ["c", null], ["d", null]]));
    for (const v of alle.values()) expect(v).toBe(2.5);
    const gemischt = ligageldWertungsRaenge(new Map<string, number | null>([["a", 1], ["b", 3], ["neu", null]]));
    expect(gemischt.get("a")).toBe(1);
    expect(gemischt.get("neu")).toBe(2);
    expect(gemischt.get("b")).toBe(3);
    expect([...gemischt.values()].reduce((x, y) => x + y, 0)).toBe(6);
  });

  it("Bester der Wertung bekommt dreimal so viel wie der Letzte (Sockel + Platzgeld)", () => {
    expect(ligageldGesamt(48, 1, 20) / ligageldGesamt(48, 20, 20)).toBeCloseTo(3, 1);
  });
});

const ENV = ["OLY_LIGAGELD", "NEXT_PUBLIC_OLY_LIGAGELD"] as const;
const gemerkt: Record<string, string | undefined> = {};

/** Neues Spiel (32 Teams, 16 in Liga 1, 16 in Liga 2) in Saison `saison`; `historie` = abgeschlossene Saisons als Kurzfassung (juengste zuerst, wie die App sie traegt). */
function spiel(saison: number, historie: Array<Record<string, { liga: 1 | 2; rank: number }>>): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.season = { ...gs.season, id: `season-${saison}` } as GameState["season"];
  gs.seasonState = { ...gs.seasonState, seasonId: `season-${saison}` } as GameState["seasonState"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  gs.seasonState.foundationSeasonHistory = historie.map((jahr, k) => ({
    seasonId: `season-${saison - 1 - k}`,
    teams: Object.entries(jahr).map(([teamId, e]) => ({ teamId, rank: e.rank, leagueTier: `liga${e.liga}` })),
  })) as never;
  return stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs))));
}

describe("ligageld wertung: Spielstand", () => {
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

  const ids = (gs: GameState) => gs.teams.map((t) => t.teamId);

  it("Standard fuer neue Spiele: laufend, Ligageld gilt, kein Preisgeld am Saisonende", () => {
    const gs = spiel(1, []);
    expect(ligageldFuer(gs)).toBe("laufend");
    expect(ligageldLaufendAktiv(gs)).toBe(true);
    expect(ligageldAktiv(gs)).toBe(true);
    expect(ligageldWertungAktiv(gs)).toBe(true);
    expect(ligageldPreisgeldZeile(gs, gs.teams[0]!.teamId)).toBeNull();
  });

  it("erste Saison: alle bekommen die Ligamitte, also gleich viel je Liga", () => {
    const gs = spiel(1, []);
    const l1 = ids(gs).slice(0, 16);
    for (const id of l1) expect(ligageldWertungsRang(gs, id)).toBe(8.5);
    const betrag = ligageldLaufendJahr(gs, l1[0]!);
    expect(betrag).toBeGreaterThan(0);
    for (const id of l1) expect(ligageldLaufendJahr(gs, id)).toBe(betrag);
    // Mitte des Platzgelds = Gesamtmittel: Sockel + Preisgeld der Mitte = Ligamitte
    expect(betrag).toBeCloseTo(ligageldTeam(gs, l1[0]!)!.mitte, 0);
  });

  it("zwei Saisons Historie: Rang folgt der Wertung innerhalb der Liga, Bester : Letzter = 3 : 1, Summe der Liga bleibt", () => {
    const ts = createSingleplayerGameState().teams.map((t) => t.teamId);
    const jahr = Object.fromEntries(ts.map((id, i) => [id, i < 16 ? { liga: 1 as const, rank: i + 1 } : { liga: 2 as const, rank: i - 15 }]));
    const gs = spiel(3, [jahr, jahr]);
    const l1 = ids(gs).slice(0, 16);
    expect(ligageldWertungsRang(gs, l1[0]!)).toBe(1);
    expect(ligageldWertungsRang(gs, l1[15]!)).toBe(16);
    const bester = ligageldLaufendJahr(gs, l1[0]!);
    const letzter = ligageldLaufendJahr(gs, l1[15]!);
    expect(bester / letzter).toBeCloseTo(3, 0);
    const summe = l1.reduce((a, id) => a + ligageldLaufendJahr(gs, id), 0);
    expect(summe).toBeCloseTo(16 * ligageldTeam(gs, l1[0]!)!.mitte, -1);
  });

  it("keine Sonderregel: ein Aufsteiger steht mit 16 plus Platz ganz unten, ein Absteiger oben in Liga 2", () => {
    const ts = createSingleplayerGameState().teams.map((t) => t.teamId);
    // Letzte Saison: Liga 1 = die ersten 16 (Team 15 wurde Letzter), Liga 2 = die uebrigen (Team 16 wurde Meister). Jetzt getauscht.
    const jahr = Object.fromEntries(ts.map((id, i) => [id, i < 16 ? { liga: 1 as const, rank: i + 1 } : { liga: 2 as const, rank: i - 15 }]));
    const gs = spiel(2, [jahr]);
    const abgestiegen = ts[15]!;
    const aufgestiegen = ts[16]!;
    const gs2 = {
      ...gs,
      seasonState: { ...gs.seasonState, leagueByTeamId: { ...gs.seasonState.leagueByTeamId, [abgestiegen]: "liga2", [aufgestiegen]: "liga1" } },
    } as GameState;
    // Aufsteiger (Gesamtplatz 17) liegt hinter allen 15 Gebliebenen (1 bis 15): Rang 16 in Liga 1
    expect(ligageldWertungsRang(gs2, aufgestiegen)).toBe(16);
    // Absteiger (Gesamtplatz 16) liegt vor allen Liga-2-Klubs (17 plus): Rang 1 in Liga 2
    expect(ligageldWertungsRang(gs2, abgestiegen)).toBe(1);
    expect(ligageldLaufendJahr(gs2, aufgestiegen)).toBeLessThan(ligageldLaufendJahr(gs2, ts[0]!));
  });

  it("nur fuenf Saisons, juengste zuerst: eine sechste Saison aendert nichts", () => {
    const ts = createSingleplayerGameState().teams.map((t) => t.teamId);
    const gut = Object.fromEntries(ts.map((id, i) => [id, i < 16 ? { liga: 1 as const, rank: i + 1 } : { liga: 2 as const, rank: i - 15 }]));
    const umgekehrt = Object.fromEntries(ts.map((id, i) => [id, i < 16 ? { liga: 1 as const, rank: 16 - i } : { liga: 2 as const, rank: 16 - (i - 16) }]));
    const fuenf = spiel(7, [gut, gut, gut, gut, gut]);
    const sechs = spiel(8, [gut, gut, gut, gut, gut, umgekehrt]);
    const t0 = ts[0]!;
    expect(ligageldWertungsRang(sechs, t0)).toBe(ligageldWertungsRang(fuenf, t0));
  });

  it("Rueckweg OLY_LIGAGELD=neu: Preisgeld am Saisonende statt Wertung, nur der Sockel je Spieltag", () => {
    process.env.OLY_LIGAGELD = "neu";
    const gs = spiel(1, []);
    expect(ligageldFuer(gs)).toBe("neu");
    expect(ligageldWertungAktiv(gs)).toBe(false);
    const id = gs.teams[0]!.teamId;
    expect(ligageldLaufendJahr(gs, id)).toBe(ligageldTeam(gs, id)!.sockel);
    expect(ligageldPreisgeldZeile(gs, id)).not.toBeNull();
  });

  it("Rueckweg OLY_LIGAGELD=alt: kein Ligageld", () => {
    process.env.OLY_LIGAGELD = "alt";
    const gs = spiel(1, []);
    expect(ligageldAktiv(gs)).toBe(false);
    expect(ligageldLaufendJahr(gs, gs.teams[0]!.teamId)).toBe(0);
  });
});

/** Ein Spielstand nach einem gewerteten Spieltag: `punkte` je Team in `seasonState.standings`. */
function mitTabelle(gs: GameState, punkte: Record<string, number>): GameState {
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      matchdayResults: [{ seasonId: gs.seasonState.seasonId, matchdayId: `${gs.seasonState.seasonId}-md-1` }],
      standings: Object.fromEntries(Object.entries(punkte).map(([id, p]) => [id, { points: p }])),
    },
  } as unknown as GameState;
}

describe("ligageld laufend: die laufende Saison zaehlt mit (Chris 21.12., die aktuelle plus die vier letzten)", () => {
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

  const alle = (gs: GameState) => gs.teams.map((t) => t.teamId);
  /** Absteigende Punkte je Liga nach Position in `ids`: der Erste jeder Liga hat die meisten. */
  const punkteNachPosition = (ids: string[]) => Object.fromEntries(ids.map((id, i) => [id, i < 16 ? 100 - i : 100 - (i - 16)]));

  it("Saison 1 nach dem ersten Spieltag: die Tabelle von Saison 1 zaehlt schon, nicht mehr alle gleich", () => {
    const gs0 = spiel(1, []);
    const ids = alle(gs0);
    const gs = mitTabelle(gs0, punkteNachPosition(ids));
    expect(ligageldLaufendAktiv(gs)).toBe(true);
    expect(ligageldWertungsRang(gs, ids[0]!)).toBe(1);
    expect(ligageldWertungsRang(gs, ids[15]!)).toBe(16);
    expect(ligageldWertungsRang(gs, ids[16]!)).toBe(1);
    const bester = ligageldLaufendJahr(gs, ids[0]!);
    const letzter = ligageldLaufendJahr(gs, ids[15]!);
    expect(bester).toBeGreaterThan(letzter);
    expect(bester / letzter).toBeCloseTo(3, 0);
    // Summe der Liga bleibt wie bei der Ligamitte
    const summe = ids.slice(0, 16).reduce((a, id) => a + ligageldLaufendJahr(gs, id), 0);
    expect(summe).toBeCloseTo(16 * ligageldTeam(gs, ids[0]!)!.mitte, -1);
  });

  it("vor dem ersten gewerteten Spieltag zaehlt keine Tabelle: Saison 1 Ligamitte fuer alle, auch bei Punktestaenden im Spielstand", () => {
    const gs0 = spiel(1, []);
    const ids = alle(gs0);
    const gs = { ...gs0, seasonState: { ...gs0.seasonState, standings: Object.fromEntries(Object.entries(punkteNachPosition(ids)).map(([id, p]) => [id, { points: p }])) } } as unknown as GameState;
    for (const id of ids.slice(0, 16)) expect(ligageldWertungsRang(gs, id)).toBe(8.5);
  });

  it("Gleichstand in der Tabelle teilt den Mittelwert der Plaetze (alle 0 Punkte: Ligamitte)", () => {
    const gs0 = spiel(1, []);
    const ids = alle(gs0);
    const gs = mitTabelle(gs0, Object.fromEntries(ids.map((id) => [id, 0])));
    for (const id of ids.slice(0, 16)) expect(ligageldWertungsRang(gs, id)).toBe(8.5);
    const zwei = mitTabelle(gs0, { ...Object.fromEntries(ids.map((id) => [id, 0])), [ids[0]!]: 3, [ids[1]!]: 3 });
    expect(ligageldWertungsRang(zwei, ids[0]!)).toBe(1.5);
    expect(ligageldWertungsRang(zwei, ids[1]!)).toBe(1.5);
  });

  it("Gewicht 5 fuer die laufende Saison, vier Vorjahre 4:3:2:1: ein Absturz in der Tabelle zieht gegen eine gute Vergangenheit, bleibt aber nicht Erster", () => {
    const ts = createSingleplayerGameState().teams.map((t) => t.teamId);
    const gut = Object.fromEntries(ts.map((id, i) => [id, i < 16 ? { liga: 1 as const, rank: i + 1 } : { liga: 2 as const, rank: i - 15 }]));
    const gs0 = spiel(5, [gut, gut, gut, gut]);
    // Team 0 war vier Jahre Erster, ist jetzt Letzter der Tabelle; alle anderen behalten ihre Reihenfolge
    const punkte = Object.fromEntries(ts.map((id, i) => [id, i === 0 ? 0 : i < 16 ? 100 - i : 100 - (i - 16)]));
    const gs = mitTabelle(gs0, punkte);
    // (5*16 + 4*1 + 3*1 + 2*1 + 1*1) / 15 = 6,0; Team 1: (5*1 + 4*2 + 3*2 + 2*2 + 1*2) / 15 = 1,67 ... Team 0 faellt zurueck, aber nicht ans Ende
    const r0 = ligageldWertungsRang(gs, ts[0]!)!;
    expect(r0).toBeGreaterThan(1);
    expect(r0).toBeLessThan(16);
    // Nur mit den Vorjahren (Stempel wertung) bliebe Team 0 Erster
    const mitVorjahren = ligageldVorjahreRang(gs, ts[0]!);
    expect(mitVorjahren).toBe(1);
  });

  it("Planung: Sockel plus Platzgeld nach den Vorjahren allein, springt nicht mit der Tabelle; in Saison 1 fuer alle gleich", () => {
    const gs0 = spiel(1, []);
    const ids = alle(gs0);
    const gs = mitTabelle(gs0, punkteNachPosition(ids));
    for (const id of ids.slice(0, 16)) expect(ligageldPlanungsJahr(gs, id)).toBe(ligageldPlanungsJahr(gs0, id));
    expect(ligageldPlanungsJahr(gs, ids[0]!)).toBe(ligageldPlanungsJahr(gs, ids[15]!));
    // Fuer die Auszahlung zaehlt die Tabelle dagegen sehr wohl
    expect(ligageldLaufendJahr(gs, ids[0]!)).toBeGreaterThan(ligageldLaufendJahr(gs, ids[15]!));
    const ts = createSingleplayerGameState().teams.map((t) => t.teamId);
    const gut = Object.fromEntries(ts.map((id, i) => [id, i < 16 ? { liga: 1 as const, rank: i + 1 } : { liga: 2 as const, rank: i - 15 }]));
    const g3 = spiel(3, [gut, gut]);
    expect(ligageldPlanungsJahr(g3, ts[0]!)).toBeGreaterThan(ligageldPlanungsJahr(g3, ts[15]!));
  });

  it("Stempel wertung: die laufende Tabelle zaehlt NICHT (Rueckweg OLY_LIGAGELD=wertung)", () => {
    process.env.OLY_LIGAGELD = "wertung";
    const gs0 = spiel(1, []);
    const ids = alle(gs0);
    expect(ligageldFuer(gs0)).toBe("wertung");
    const gs = mitTabelle(gs0, punkteNachPosition(ids));
    for (const id of ids.slice(0, 16)) expect(ligageldWertungsRang(gs, id)).toBe(8.5);
    expect(ligageldPlanungsJahr(gs, ids[0]!)).toBe(ligageldLaufendJahr(gs, ids[0]!));
  });

  it("Ausland: die Schnell-Wertung der laufenden Saison zaehlt mit Gewicht 5, vier Vorjahre danach", async () => {
    const { ligageldWertungsPlaetzeVon, SCHATTEN_STAMM } = await import("@/lib/schatten/schatten-spielstand");
    const n = SCHATTEN_STAMM.length;
    // Tabelle der laufenden Saison 4: Punkte so, dass der Klub mit der hoechsten Stamm-Position je Liga Meister ist
    const tabelle = SCHATTEN_STAMM.map((_, i) => [i, 0, 0, 0, 0, 0]);
    const welt = {
      version: 1, angelegtNach: 0, letzterAbschluss: 0, teams: [], verlauf: [],
      wertung: { version: 1, saison: 4, bisSpieltag: 3, tabelle, duelle: [], spieler: [], platzHistorie: [{ saison: 3, platz: new Array<number>(n).fill(1) }] },
    } as never;
    const ohne = ligageldWertungsPlaetzeVon(welt, 4, false)!;
    const mit = ligageldWertungsPlaetzeVon(welt, 4, true)!;
    // Nur Vorjahre: alle gleich (jeder war Erster) = Ligamitte je Liga; mit laufender Tabelle ist der Punktbeste vorn
    const gruppen = new Map<string, number[]>();
    SCHATTEN_STAMM.forEach((s, i) => gruppen.set(`${s.kontinent}-${s.ligaStufe}`, [...(gruppen.get(`${s.kontinent}-${s.ligaStufe}`) ?? []), i]));
    for (const idx of gruppen.values()) {
      if (idx.length < 2) continue;
      expect(ohne.get(SCHATTEN_STAMM[idx[0]!]!.id)!).toBe(ohne.get(SCHATTEN_STAMM[idx[1]!]!.id)!);
      expect(mit.get(SCHATTEN_STAMM[idx[idx.length - 1]!]!.id)!).toBeLessThan(mit.get(SCHATTEN_STAMM[idx[0]!]!.id)!);
    }
    // Ohne Tabelle der Saison und ohne Vorjahre: nichts
    expect(ligageldWertungsPlaetzeVon({ version: 1, angelegtNach: 0, letzterAbschluss: 0, teams: [], verlauf: [] } as never, 4, true)).toBeUndefined();
  });
});

describe("ligageld wertung: Ausland (Mehrjahreswertung aus der Platz-Historie der Welt)", () => {
  const welt = (historie: Array<{ saison: number; platz: number[] }> | undefined) =>
    ({ version: 1, angelegtNach: 0, letzterAbschluss: 0, teams: [], verlauf: [], wertung: historie ? { version: 1, saison: 4, bisSpieltag: 3, tabelle: [], duelle: [], spieler: [], platzHistorie: historie } : undefined }) as never;

  it("ohne abgeschlossene Saison: keine Plaetze (alle bekommen die Ligamitte)", async () => {
    const { ligageldWertungsPlaetzeVon } = await import("@/lib/schatten/schatten-spielstand");
    expect(ligageldWertungsPlaetzeVon(welt(undefined), 1)).toBeUndefined();
    expect(ligageldWertungsPlaetzeVon(welt([]), 1)).toBeUndefined();
    expect(ligageldWertungsPlaetzeVon(welt([{ saison: 4, platz: [] }]), 4)).toBeUndefined();
  });

  it("mit Historie: Rang je Liga aus 5:4:3:2:1, die laufende Saison zaehlt nicht", async () => {
    const { ligageldWertungsPlaetzeVon, SCHATTEN_STAMM } = await import("@/lib/schatten/schatten-spielstand");
    const n = SCHATTEN_STAMM.length;
    // Jeder Klub: in der letzten Saison sein Platz in der eigenen Liga, vorletzte Saison umgekehrt. Die laufende Saison (4) darf nicht eingehen.
    const gruppen = new Map<string, number[]>();
    SCHATTEN_STAMM.forEach((s, i) => gruppen.set(`${s.kontinent}-${s.ligaStufe}`, [...(gruppen.get(`${s.kontinent}-${s.ligaStufe}`) ?? []), i]));
    const letzte = new Array<number>(n).fill(0);
    const davor = new Array<number>(n).fill(0);
    const laufend = new Array<number>(n).fill(0);
    for (const idx of gruppen.values()) idx.forEach((i, pos) => { letzte[i] = pos + 1; davor[i] = idx.length - pos; laufend[i] = idx.length - pos; });
    const plaetze = ligageldWertungsPlaetzeVon(welt([{ saison: 4, platz: laufend }, { saison: 3, platz: letzte }, { saison: 2, platz: davor }]), 4)!;
    expect(plaetze.size).toBe(n);
    for (const idx of gruppen.values()) {
      // Wer zuletzt Erster war (5 x 1 + 4 x letzter), bleibt vorn, solange die Liga mehr als einen Klub hat; die Summe der Raenge ist n(n+1)/2.
      const raenge = idx.map((i) => plaetze.get(SCHATTEN_STAMM[i]!.id)!);
      expect(raenge.reduce((a, b) => a + b, 0)).toBeCloseTo((idx.length * (idx.length + 1)) / 2, 6);
      if (idx.length > 1) expect(plaetze.get(SCHATTEN_STAMM[idx[0]!]!.id)!).toBeLessThan(plaetze.get(SCHATTEN_STAMM[idx[idx.length - 1]!]!.id)!);
    }
  });
});
