/**
 * PRAEGUNG (30.12., lib/persoenlichkeit/praegung.ts): Altersstufen, beide Grenzen, Bremsen, einmalige Buchung, Wiedergeburt,
 * ohne Stempel unveraendert, Streuung schrumpft nicht. Alles synthetisch, kein Saisonlauf.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ergaenzeLebenslaeufe } from "@/lib/alter/lebenslauf";
import { gebeWiedergeburten } from "@/lib/alter/karriere-ende";
import {
  PERSOENLICHKEITS_WERTE,
  berechnePersoenlichkeitsWerte,
  persoenlichkeitVon,
  persoenlichkeitsHerleitung,
  type PersoenlichkeitsSpieler,
  type PersoenlichkeitsWert,
  type PersoenlichkeitsWerte,
} from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import {
  PRAEGUNG,
  auffaelligsteZuege,
  buchePraegungMitProtokoll,
  buchePraegungSaisonende,
  praegungsAlterFaktor,
  rechnePraegung,
  type PraegungsAnlass,
} from "@/lib/persoenlichkeit/praegung";
import type { GameState } from "@/lib/data/olyDataTypes";

const mitte = (o: Partial<PersoenlichkeitsWerte> = {}): PersoenlichkeitsWerte => ({ AGG: 50, PRO: 50, EHR: 50, NER: 50, FAI: 50, LOY: 50, TEA: 50, RAM: 50, FUE: 50, ...o });
const anlass = (wert: PersoenlichkeitsWert, punkte: number, u = "test"): PraegungsAnlass => ({ u, wert, punkte, grund: "Test" });

describe("Praegung: Rechnung", () => {
  it("Altersstufen", () => {
    expect([18, 21, 22, 25, 26, 29, 30, 33, 34, 40].map(praegungsAlterFaktor)).toEqual([1, 1, 0.75, 0.75, 0.5, 0.5, 0.25, 0.25, 0.1, 0.1]);
    expect(praegungsAlterFaktor(null)).toBe(PRAEGUNG.alterUnbekannt);
    const r = rechnePraegung({ werte: mitte(), alter: 19, anlaesse: [anlass("TEA", 3)] });
    expect(r.praegung).toEqual({ TEA: 3 });
    expect(rechnePraegung({ werte: mitte(), alter: 23, anlaesse: [anlass("TEA", 4)] }).praegung).toEqual({ TEA: 3 });
  });

  it("hoechstens 10 je Saison und 30 insgesamt", () => {
    const viele = Array.from({ length: 20 }, (_, i) => anlass("LOY", 5, `u${i}`));
    expect(rechnePraegung({ werte: mitte(), alter: 18, anlaesse: viele }).praegung.LOY).toBe(PRAEGUNG.jeSaisonMax);
    let p = {};
    for (let s = 0; s < 40; s += 1) p = rechnePraegung({ werte: mitte(), bisher: p, alter: 18, anlaesse: viele }).praegung;
    expect(p).toEqual({ LOY: PRAEGUNG.gesamtMax });
    const runter = viele.map((a) => ({ ...a, punkte: -a.punkte }));
    for (let s = 0; s < 80; s += 1) p = rechnePraegung({ werte: mitte(), bisher: p, alter: 18, anlaesse: runter }).praegung;
    expect(p).toEqual({ LOY: -PRAEGUNG.gesamtMax });
  });

  it("Bremsen: auffaellige Zuege halb, weit weg schwerer, derselbe Weg nutzt sich ab, zurueck ungebremst", () => {
    expect(auffaelligsteZuege(mitte({ AGG: 90, FAI: 20, TEA: 60 }))).toEqual(["AGG", "FAI"]);
    expect(rechnePraegung({ werte: mitte({ AGG: 90 }), alter: 18, anlaesse: [anlass("AGG", 4)] }).praegung.AGG).toBe(2);
    expect(rechnePraegung({ werte: mitte(), bisher: { TEA: 15 }, alter: 18, anlaesse: [anlass("TEA", 4)] }).praegung.TEA).toBe(17);
    expect(rechnePraegung({ werte: mitte(), bisher: { TEA: 15 }, alter: 18, anlaesse: [anlass("TEA", -4)] }).praegung.TEA).toBe(11);
    const a = rechnePraegung({ werte: mitte(), alter: 18, anlaesse: [anlass("TEA", 5)] });
    const b = rechnePraegung({ werte: mitte(), alter: 18, anlaesse: [anlass("TEA", 5)], weg: a.weg });
    expect(a.praegung.TEA).toBe(5);
    expect(b.praegung.TEA).toBe(4);
  });

  it("Alterung: ab 26 die zwei Zuege +1 von der Mitte weg, ab 30 milder", () => {
    const werte = mitte({ FAI: 20, PRO: 80, AGG: 60 });
    expect(rechnePraegung({ werte, alter: 25, anlaesse: [] }).praegung).toEqual({});
    expect(rechnePraegung({ werte, alter: 26, anlaesse: [] }).praegung).toEqual({ FAI: -1, PRO: 1 });
    expect(rechnePraegung({ werte, alter: 30, anlaesse: [] }).praegung).toEqual({ FAI: -1, PRO: 1, AGG: -1 });
    expect(rechnePraegung({ werte: mitte({ AGG: 90, PRO: 80 }), alter: 30, anlaesse: [] }).praegung).toEqual({ AGG: 1, PRO: 1 });
  });

  it("der Kern addiert die Praegung, auch auf festgelegte Werte, begrenzt auf 1 bis 100", () => {
    const spieler: PersoenlichkeitsSpieler = { traitsPositive: [], traitsNegative: [], persoenlichkeit: { FAI: 95 }, praegung: { FAI: 20, LOY: -8.4 } };
    const w = berechnePersoenlichkeitsWerte(spieler);
    expect(w.FAI).toBe(100);
    expect(w.LOY).toBe(42);
    expect(persoenlichkeitsHerleitung(spieler).LOY).toMatchObject({ praegung: -8, wert: 42 });
    expect(persoenlichkeitsHerleitung({ traitsPositive: [], traitsNegative: [] }).LOY.praegung).toBe(0);
  });
});

/** Kleiner Spielstand: ein Team, 10 gewertete Spieltage, Kapitaen k, Spieler a (spielt), b (Bank). */
function stand(opts: { stempel?: boolean } = {}): GameState {
  const matchdayIds = Array.from({ length: 10 }, (_, i) => `md-${i + 1}`);
  const spieler = (id: string) => ({ id, name: id, race: "Human", gender: "m", alignment: "", className: "", subclasses: [], traitsPositive: [], traitsNegative: [] });
  const gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Saison 1", matchdayIds },
    players: ["a", "b", "k"].map(spieler),
    teams: [{ teamId: "T", name: "T", cash: 0 }],
    rosters: ["a", "b", "k"].map((id) => ({ id: `r-${id}`, teamId: "T", playerId: id })),
    teamCaptains: [{ seasonId: "season-1", teamId: "T", playerId: "k" }],
    transferHistory: [],
    playerLifecycle: ["a", "b", "k"].map((id) => ({ playerId: id, alterBasis: 20, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 31, abbauTempo: 1, karriereEnde: 36, leben: 1 })),
    seasonState: {
      seasonId: "season-1",
      alterRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      ...(opts.stempel === false ? {} : { praegung: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } }),
      standings: {},
      matchdayResults: matchdayIds.map((m) => ({ id: `res-${m}`, seasonId: "season-1", matchdayId: m, status: "preview_applied" })),
      playerDisciplinePerformances: matchdayIds.flatMap((m) => ["a", "k"].map((p) => ({ matchdayResultId: `res-${m}`, teamId: "T", playerId: p }))),
      kartenStrafenStand: {
        gespraeche: [
          { s: "season-1", m: "md-3", t: "T", p: "a", a: "passt", h: "normal" },
          { s: "season-1", m: "md-6", t: "T", p: "a", a: "passt", h: "normal" },
        ],
      },
    },
  };
  return gs as unknown as GameState;
}

describe("Praegung: Buchung am Saisonende", () => {
  it("bucht Bank, Kapitaen, volle Saison und Gespraeche; genau einmal", () => {
    const vorher = stand();
    const { gameState, protokoll } = buchePraegungMitProtokoll(vorher);
    const p = (id: string) => gameState.players.find((x) => x.id === id)!.praegung ?? {};
    expect(p("a").LOY).toBeGreaterThan(0);
    expect(p("a").FAI).toBe(-2);
    expect(p("b").EHR).toBeLessThan(0);
    expect(p("b").RAM).toBeLessThan(0);
    expect(p("k").FUE).toBeGreaterThan(0);
    expect(protokoll.get("a")!.map((z) => z.u)).toContain("passt");
    expect(gameState.seasonState.praegungStand?.saison).toBe("season-1");
    expect(buchePraegungSaisonende(gameState)).toBe(gameState);
    // nichts mutiert, neues Objekt je Aenderung (Zwischenspeicher)
    expect(vorher.players.every((x) => x.praegung === undefined)).toBe(true);
    const a = vorher.players[0];
    persoenlichkeitVon(a);
    expect(persoenlichkeitVon(gameState.players[0]).werte.LOY).toBeGreaterThan(persoenlichkeitVon(a).werte.LOY);
  });

  it("ohne Stempel bleibt alles dieselbe Referenz", () => {
    const gs = stand({ stempel: false });
    expect(buchePraegungSaisonende(gs)).toBe(gs);
  });

  it("Notbremse und Rueckweg buchen nicht", () => {
    process.env.OLY_PRAEGUNG = "aus-sofort";
    try {
      const gs = stand();
      expect(buchePraegungSaisonende(gs)).toBe(gs);
    } finally {
      delete process.env.OLY_PRAEGUNG;
    }
  });

  it("Wiedergeburt: das neue Leben startet ohne Praegung und ohne Merker", () => {
    let gs = buchePraegungSaisonende(stand());
    const attribute = Object.fromEntries(["power", "health", "stamina", "speed", "dexterity", "awareness", "intelligence", "determination", "will", "charisma", "spirit", "torment"].map((k) => [k, 50]));
    gs = ergaenzeLebenslaeufe("save", gs as never) as unknown as GameState;
    gs = {
      ...gs,
      season: { id: "season-2", name: "Saison 2", matchdayIds: [] },
      players: gs.players.map((p) => ({ ...p, attributeSheetStats: attribute, rating: 50 })),
      seasonState: {
        ...gs.seasonState,
        seasonId: "season-2",
        alterRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
        karriereBuch: { seasonId: "season-1", saison: 1, spieltag: 10, ausgefuehrt: true, wiedergeboren: false, entscheidungen: [{ playerId: "a", ende: true, alter: 36, teamId: "T" }] },
      },
    } as never;
    const ergebnis = gebeWiedergeburten("save", gs);
    expect(ergebnis.ids).toEqual(["a"]);
    expect(ergebnis.gameState.players.find((p) => p.id === "a")!.praegung).toBeUndefined();
    expect(ergebnis.gameState.seasonState.praegungStand?.jahre?.a).toBeUndefined();
    expect(ergebnis.gameState.players.find((p) => p.id === "k")!.praegung).toBeDefined();
  });
});

describe("Praegung: die Streuung schrumpft nicht", () => {
  it("synthetisch: Liga mit zufaelligen Anlaessen ueber zehn Saisons", () => {
    const liga = (JSON.parse(readFileSync("data/generated/oly-player-stats.json", "utf8")) as PersoenlichkeitsSpieler[]).slice(0, 600);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // Anlaesse in beide Richtungen, gleich haeufig: die Praegung darf die Liga nicht zur Mitte ziehen.
    const streuung = (werte: PersoenlichkeitsWerte[], k: PersoenlichkeitsWert) => {
      const m = werte.reduce((s, w) => s + w[k], 0) / werte.length;
      return Math.sqrt(werte.reduce((s, w) => s + (w[k] - m) ** 2, 0) / werte.length);
    };
    const vorher = liga.map((p) => berechnePersoenlichkeitsWerte(p));
    const nachher = liga.map((p, i) => {
      let praegung = {};
      let weg = {};
      const start = 18 + Math.floor(rnd() * 14);
      for (let s = 0; s < 10; s += 1) {
        const anlaesse = PERSOENLICHKEITS_WERTE.flatMap((k) => (rnd() < 0.25 ? [anlass(k, rnd() < 0.5 ? 3 : -3, rnd() < 0.5 ? "x" : "y")] : []));
        const r = rechnePraegung({ werte: berechnePersoenlichkeitsWerte({ ...liga[i]!, praegung }), bisher: praegung, alter: start + s, anlaesse, weg });
        praegung = r.praegung;
        weg = r.weg;
      }
      return berechnePersoenlichkeitsWerte({ ...p, praegung });
    });
    for (const k of PERSOENLICHKEITS_WERTE) expect(streuung(nachher, k), k).toBeGreaterThanOrEqual(streuung(vorher, k));
  });
});
