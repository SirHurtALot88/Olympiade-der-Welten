/**
 * Der Saisonkalender in Wochen (26.12., `lib/season/saison-kalender.ts`): jede Woche einer Saison, Spieltagzahl nicht fest,
 * alter Spielstand ohne Kalender.
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleSaisonKalender, stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { baueKalenderWochen, kalenderFuer, schliesseKalenderWocheAb } from "@/lib/season/saison-kalender";

const spieltage = (n: number) => Array.from({ length: n }, (_, i) => `md-${i + 1}`);

function neuesSpiel(n = 20, saison = "season-1"): GameState {
  return stempleSaisonKalenderNeuesSpiel({
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: saison, matchdayIds: spieltage(n), currentMatchday: 1 },
    matchdayState: { matchdayId: "md-1", status: "planning" },
    seasonState: { seasonId: saison, matchdayResults: [] },
  } as unknown as GameState);
}

/** Der Spieltag des aktuellen Stands wird gewertet (noch nicht weitergeschaltet). */
function werte(gs: GameState): GameState {
  return {
    ...gs,
    matchdayState: { ...gs.matchdayState, status: "resolved" },
    seasonState: {
      ...gs.seasonState,
      matchdayResults: [...gs.seasonState.matchdayResults!, { seasonId: gs.season.id, matchdayId: gs.matchdayState.matchdayId } as never],
    },
  };
}

/** Wie `matchday-progress-service`: nächster Spieltag, nach dem letzten `season_completed`. */
function weiter(gs: GameState): GameState {
  const nummer = gs.season.currentMatchday + 1;
  if (nummer > gs.season.matchdayIds.length) return { ...gs, gamePhase: "season_completed" };
  return {
    ...gs,
    season: { ...gs.season, currentMatchday: nummer },
    matchdayState: { ...gs.matchdayState, matchdayId: gs.season.matchdayIds[nummer - 1]!, status: "planning" },
  };
}

/** Spielt eine ganze Saison durch und liefert jede gesehene Woche als Kurzzeile. */
function laufeDurch(start: GameState) {
  let gs = start;
  const gesehen: string[] = [];
  for (let schritt = 0; schritt < 200; schritt += 1) {
    const kalender = kalenderFuer(gs)!;
    if (kalender.abgeschlossen) return { gesehen, ende: gs };
    const { aktuell } = kalender;
    gesehen.push(`${aktuell.nr} ${aktuell.art} ${aktuell.imBlock}`);
    gs = aktuell.art === "spieltag" ? weiter(werte(gs)) : schliesseKalenderWocheAb(gs, aktuell.nr);
  }
  throw new Error("Saison endet nicht");
}

const soll = (ersteHaelfte: number, zweiteHaelfte: number) => {
  const bloecke: Array<[string, number, number]> = [
    ["preseason", 1, 3],
    ["spieltag", 1, ersteHaelfte],
    ["winterpause", 1, 3],
    ["spieltag", ersteHaelfte + 1, zweiteHaelfte],
    ["postseason", 1, 3],
  ];
  return bloecke.flatMap(([art, ab, anzahl]) => Array.from({ length: anzahl }, (_, i) => `${art} ${ab + i}`)).map((z, i) => `${i + 1} ${z}`);
};

describe("saison-kalender: Wochen", () => {
  it("20 Spieltage: 29 Wochen, jede genau einmal und in der Reihenfolge", () => {
    const { gesehen } = laufeDurch(neuesSpiel(20));
    expect(gesehen).toHaveLength(29);
    expect(gesehen).toEqual(soll(10, 10));
  });

  it("die Zahl der Spieltage ist nicht fest: 10, 11 und 3 (ohne Winterpause)", () => {
    expect(laufeDurch(neuesSpiel(10)).gesehen).toEqual(soll(5, 5));
    expect(laufeDurch(neuesSpiel(11)).gesehen).toEqual(soll(5, 6));
    expect(baueKalenderWochen(spieltage(3)).map((w) => w.art)).toEqual([
      ...Array(3).fill("preseason"),
      ...Array(3).fill("spieltag"),
      ...Array(3).fill("postseason"),
    ]);
  });

  it("Start: Preseason Woche 1, nächster Halt ist Woche 2", () => {
    const k = kalenderFuer(neuesSpiel())!;
    expect(k.wochen).toHaveLength(29);
    expect(k.aktuell).toMatchObject({ nr: 1, art: "preseason", imBlock: 1, spieltag: null });
    expect(k.naechsterHalt).toMatchObject({ nr: 2, art: "preseason" });
    expect(k.abgeschlossen).toBe(false);
  });

  it("in der Hinrunde ist der nächste Halt die Winterpause, am Saisonende keiner mehr", () => {
    const gs = weiter(werte(neuesSpiel()));
    const k = kalenderFuer(gs)!;
    expect(k.aktuell).toMatchObject({ nr: 5, art: "spieltag", spieltag: 2, matchdayId: "md-2" });
    expect(k.naechsteWoche).toMatchObject({ nr: 6, spieltag: 3 });
    expect(k.naechsterHalt).toMatchObject({ nr: 14, art: "winterpause" });
    const ende = kalenderFuer(laufeDurch(neuesSpiel()).ende)!;
    expect(ende.aktuell.nr).toBe(29);
    expect(ende.abgeschlossen).toBe(true);
    expect(ende.naechsterHalt).toBeNull();
    expect(ende.naechsteWoche).toBeNull();
  });

  it("gewertet, aber noch nicht weitergeschaltet: die Woche des Spieltags bleibt", () => {
    expect(kalenderFuer(werte(neuesSpiel()))!.aktuell).toMatchObject({ art: "spieltag", spieltag: 1 });
  });

  it("ein gespielter Spieltag beendet die Pause auch ohne Klick", () => {
    // Niemand hat die Preseason abgeschlossen (z. B. Quick-Sim): der Spielstand zählt.
    let gs = neuesSpiel();
    for (let i = 0; i < 10; i += 1) gs = weiter(werte(gs));
    expect(kalenderFuer(gs)!.aktuell).toMatchObject({ nr: 14, art: "winterpause", imBlock: 1 });
    expect(kalenderFuer(weiter(werte(gs)))!.aktuell).toMatchObject({ art: "spieltag", spieltag: 12 });
  });

  it("Abschluss: doppelter Klick, falsche Woche und Spieltag-Woche ändern nichts", () => {
    const start = neuesSpiel();
    const nachEins = schliesseKalenderWocheAb(start, 1);
    expect(kalenderFuer(nachEins)!.aktuell.nr).toBe(2);
    expect(schliesseKalenderWocheAb(nachEins, 1)).toBe(nachEins);
    expect(schliesseKalenderWocheAb(nachEins, 3)).toBe(nachEins);
    const spieltag = weiter(werte(start));
    expect(schliesseKalenderWocheAb(spieltag, kalenderFuer(spieltag)!.aktuell.nr)).toBe(spieltag);
  });

  it("die neue Saison beginnt wieder mit Preseason Woche 1", () => {
    const { ende } = laufeDurch(neuesSpiel());
    const naechste = stempleSaisonKalender({
      ...ende,
      gamePhase: "season_active",
      season: { id: "season-2", matchdayIds: spieltage(20), currentMatchday: 1 },
      matchdayState: { matchdayId: "md-1", status: "planning" },
      seasonState: { ...ende.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as unknown as GameState);
    expect(kalenderFuer(naechste)!.aktuell).toMatchObject({ nr: 1, art: "preseason" });
  });

  it("Saisonende-Phasen und Playoff-Spieltage zählen zur Postseason und verlängern den Kalender nicht", () => {
    let gs = neuesSpiel();
    for (let i = 0; i < 20; i += 1) gs = weiter(werte(gs));
    for (const gamePhase of ["season_completed", "season_review", "next_season_ready"] as const) {
      expect(kalenderFuer({ ...gs, gamePhase })!.aktuell).toMatchObject({ nr: 27, art: "postseason", imBlock: 1 });
    }
    const playoff = {
      ...gs,
      gamePhase: "season_active" as const,
      season: { ...gs.season, matchdayIds: [...gs.season.matchdayIds, "season-1-playoff-1-r1"], currentMatchday: 21 },
      matchdayState: { ...gs.matchdayState, matchdayId: "season-1-playoff-1-r1", status: "planning" as const },
    };
    expect(kalenderFuer(playoff)!.wochen).toHaveLength(29);
    expect(kalenderFuer(playoff)!.aktuell.art).toBe("postseason");
  });
});

describe("saison-kalender: alter Spielstand", () => {
  const alt = () =>
    stempleSaisonKalender({
      scenarioMeta: { gameMode: "battle" },
      gamePhase: "season_active",
      season: { id: "season-1", matchdayIds: spieltage(20), currentMatchday: 1 },
      matchdayState: { matchdayId: "md-1", status: "planning" },
      seasonState: { seasonId: "season-1", matchdayResults: [] },
    } as unknown as GameState);

  it("hat keinen Kalender und nichts abzuschließen", () => {
    const gs = alt();
    expect(kalenderFuer(gs)).toBeNull();
    expect(schliesseKalenderWocheAb(gs, 1)).toBe(gs);
    expect(gs.seasonState).not.toHaveProperty("kalender");
  });

  it("auch nicht in der nächsten Saison", () => {
    const gs = alt();
    const naechste = stempleSaisonKalender({
      ...gs,
      season: { ...gs.season, id: "season-2" },
      seasonState: { ...gs.seasonState, seasonId: "season-2" },
    });
    expect(kalenderFuer(naechste)).toBeNull();
  });
});
