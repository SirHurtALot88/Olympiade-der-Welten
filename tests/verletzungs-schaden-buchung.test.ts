import { afterEach, describe, expect, it } from "vitest";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { bucheVerletzungsSchadenNachSpieltag } from "@/lib/verletzung/verletzungs-schaden-spieltag";
import { wuerfleVerletzungsSchaden } from "@/lib/verletzung/verletzungs-schaden";
import { ohneVerletzungsAbzug } from "@/lib/verletzung/verletzungs-abzug";
import { verletzungsSchaedenFuer } from "@/lib/verletzung/verletzungs-schaden-anzeige";

const ATTRIBUTE = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"];
const werte = () => Object.fromEntries(ATTRIBUTE.map((a) => [a, 60]));
const TAGE = ["md-1", "md-2", "md-3", "md-4", "md-5", "md-6"];
const marke = (feld: string) => ({ [feld]: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } });

function stand(events: unknown[]): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: TAGE },
    seasonState: { seasonId: "season-1", matchdayResults: [], injuryEvents: events, ...marke("verletzungsFolgen"), ...marke("verletzungsSchaden") },
    players: [{ id: "p1", name: "Probe", attributeSheetStats: werte(), seasonTrainingAccumulator: { seasonId: "season-1", startAttribute: werte() }, disciplineRatings: {} }],
    rosters: [{ playerId: "p1", teamId: "t1" }],
    teams: [],
    disciplines: [],
  } as unknown as GameState;
}

const ereignis = (id: string, extra: Record<string, unknown> = {}) => ({
  eventId: id,
  seasonId: "season-1",
  matchdayId: "md-1",
  playerId: "p1",
  teamId: "t1",
  result: "injured",
  ursache: "einsatz",
  schwere: "sehr_schwer",
  art: "knieband",
  diagnose: "Kreuzbandriss",
  unavailableUntil: "md-3",
  ...extra,
});

/** Eine Saat, die trifft (sehr schwer: 75 %). */
function trefferKennung(): string {
  for (let i = 0; ; i += 1) if (wuerfleVerletzungsSchaden({ saat: `save:e${i}`, schwere: "sehr_schwer", art: "knieband", wert: () => 60 })) return `e${i}`;
}

const buche = (gs: GameState, md: string) => bucheVerletzungsSchadenNachSpieltag(gs, { saveId: "save", seasonId: "season-1", matchdayId: md });
const speed = (gs: GameState) => (gs.players[0]!.attributeSheetStats as unknown as Record<string, number>).speed;
const start = (gs: GameState) => (gs.players[0]!.seasonTrainingAccumulator!.startAttribute as unknown as Record<string, number>).speed;

afterEach(() => delete process.env.OLY_VERLETZUNG_SCHADEN);

describe("Folgeschaden buchen", () => {
  const id = trefferKennung();

  it("leicht, Ausdauer und Training kosten nie", () => {
    for (const extra of [{ schwere: "leicht" }, { ursache: "ausdauer" }, { ursache: "training" }, { result: "healthy" }]) {
      const gs = stand([ereignis(id, extra)]);
      expect(buche(gs, "md-1")).toBe(gs);
    }
  });

  it("zieht ab, erholt sich nach der Rueckkehr in drei Schritten und behaelt den Rest", () => {
    let gs = buche(stand([ereignis(id)]), "md-1");
    const eintrag = gs.players[0]!.verletzungsSchaeden![0]!;
    const verlust = eintrag.verlust.speed!;
    expect(speed(gs)).toBeCloseTo(60 - verlust, 1);
    expect(start(gs)).toBeCloseTo(speed(gs), 1);
    // Sehr schwer: 20 bis 50 % kommen zurueck (Chris 30.12.).
    expect(eintrag.zurueckAnteil).toBeGreaterThanOrEqual(0.2);
    expect(eintrag.zurueckAnteil).toBeLessThanOrEqual(0.5);
    expect(buche(gs, "md-1")).toBe(gs);
    // Waehrend des Ausfalls (md-2, md-3) keine Erholung.
    expect(speed(buche(buche(gs, "md-2"), "md-3"))).toBe(speed(gs));
    for (const md of ["md-4", "md-5", "md-6"]) gs = buche(gs, md);
    expect(speed(gs)).toBeCloseTo(60 - verlust * (1 - eintrag.zurueckAnteil), 1);
    expect(start(gs)).toBeCloseTo(speed(gs), 1);
    expect(gs.players[0]!.verletzungsSchaeden![0]!.fertig).toEqual({ seasonId: "season-1", matchdayId: "md-6" });
    expect(buche(gs, "md-6")).toBe(gs);
  });

  it.each([
    ["mittel", 0.5, 1],
    ["schwer", 0.2, 0.5],
    ["sehr_schwer", 0.2, 0.5],
  ] as const)("%s: zurueck kommen %s bis %s des Verlusts", (schwere, von, bis) => {
    const anteile = Array.from({ length: 400 }, (_, i) => wuerfleVerletzungsSchaden({ saat: `a:${i}`, schwere, art: "knieband", wert: () => 60 })?.zurueckAnteil).filter((a) => a != null);
    expect(Math.min(...anteile)).toBeGreaterThanOrEqual(von);
    expect(Math.max(...anteile)).toBeLessThanOrEqual(bis);
  });

  it("Luft zum Potenzial rechnet ohne den Abzug", () => {
    const gs = buche(stand([ereignis(id)]), "md-1");
    const player = gs.players[0] as Player;
    const ohne = ohneVerletzungsAbzug(player.attributeSheetStats as unknown as Record<string, number>, player);
    expect(ohne.speed).toBeCloseTo(60, 1);
  });

  it("Anzeige: nur der eigene Klub, verloren = zurueck + bleibt", () => {
    const gs = buche(stand([ereignis(id)]), "md-1");
    expect(verletzungsSchaedenFuer(gs, "p1", "fremd")).toEqual([]);
    const [a] = verletzungsSchaedenFuer(gs, "p1", "t1");
    for (const z of a!.attribute) expect(z.kommtZurueck + z.bleibt).toBeCloseTo(z.verloren, 0);
  });

  it("Rueckweg gibt alles zurueck", () => {
    const gs = buche(stand([ereignis(id)]), "md-1");
    process.env.OLY_VERLETZUNG_SCHADEN = "alt-sofort";
    const alt = buche(gs, "md-2");
    expect(speed(alt)).toBe(60);
    expect(start(alt)).toBe(60);
    expect(alt.players[0]!.verletzungsSchaeden).toBeUndefined();
  });

  it("Ausfall ueber das Saisonende: Schaden bleibt stehen, die Erholung beginnt in der neuen Saison", () => {
    let gs = buche(stand([ereignis(id, { matchdayId: "md-5", unavailableUntil: "md-6", ueberhangSpieltage: 11 })]), "md-5");
    const eintrag = gs.players[0]!.verletzungsSchaeden![0]!;
    gs = buche(gs, "md-6"); // letzter Spieltag, er fehlt noch
    const verletzt = speed(gs);
    expect(verletzt).toBeCloseTo(60 - eintrag.verlust.speed!, 1);
    // Saisonwechsel wie im Spiel: die Spieler wandern unveraendert mit, die neue Saison zaehlt wieder ab md-1.
    gs = { ...gs, season: { ...gs.season, id: "season-2" }, seasonState: { ...gs.seasonState, seasonId: "season-2", injuryEvents: [] } } as GameState;
    expect(speed(gs)).toBe(verletzt);
    const neu = (md: string) => (gs = bucheVerletzungsSchadenNachSpieltag(gs, { saveId: "save", seasonId: "season-2", matchdayId: md }));
    neu("md-1");
    expect(speed(gs)).toBeGreaterThan(verletzt);
    for (const md of ["md-2", "md-3"]) neu(md);
    expect(speed(gs)).toBeCloseTo(60 - eintrag.verlust.speed! * (1 - eintrag.zurueckAnteil), 1);
    expect(gs.players[0]!.verletzungsSchaeden![0]!.fertig?.seasonId).toBe("season-2");
  });

  it.each([
    ["Verkauf", [{ playerId: "p1", teamId: "t2" }]],
    ["Leihe", [{ playerId: "p1", teamId: "t2", leihe: { vonTeamId: "t1" } }]],
    ["vertragslos", []],
  ])("%s: Schaden und Erholung haengen am Spieler, nicht am Klub", (_fall, rosters) => {
    let gs = buche(stand([ereignis(id)]), "md-1");
    const eintrag = gs.players[0]!.verletzungsSchaeden![0]!;
    gs = { ...gs, rosters } as unknown as GameState;
    for (const md of TAGE.slice(1)) gs = buche(gs, md);
    expect(speed(gs)).toBeCloseTo(60 - eintrag.verlust.speed! * (1 - eintrag.zurueckAnteil), 1);
    expect(gs.players[0]!.verletzungsSchaeden![0]!.fertig).toBeDefined();
  });

  it("Auslandsverletzung ab mittel kann kosten", () => {
    let getroffen = false;
    for (let tag = 1; tag <= 5 && !getroffen; tag += 1) {
      const gs = { ...stand([]), schattenWelt: { teams: [], wertung: { saison: 1, verletzungen: [["p1", tag, 12, "Kreuzbandriss"]] } } } as unknown as GameState;
      getroffen = speed(buche(gs, `md-${Math.min(6, tag + 1)}`)) < 60;
    }
    expect(getroffen).toBe(true);
  });
});
