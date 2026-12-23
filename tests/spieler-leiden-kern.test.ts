/**
 * LEIDEN (23.12.): Abzug-Konto, Buchung je Spieltag (Anlass, Häufigkeit, Heilung, Rückweg) und Nebel.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState, Player, PlayerLeidenRecord, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { gibAbzuegeZurueck, setzeAttributAbzug } from "@/lib/leiden/attribut-abzug";
import { leidenAnsichtFuer } from "@/lib/leiden/leiden-ansicht";
import { buildLeidenMeldungen } from "@/lib/leiden/leiden-meldungen";
import { bucheLeidenNachSpieltag } from "@/lib/leiden/leiden-spieltag";
import { leidenMoralZeilen, leidenTrainingsFaktor } from "@/lib/leiden/leiden-wirkung";

const ENV = ["OLY_SPIELER_LEIDEN", "NEXT_PUBLIC_OLY_SPIELER_LEIDEN"] as const;
const gemerkt: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const k of ENV) {
    gemerkt[k] = process.env[k];
    delete process.env[k];
  }
});
afterEach(() => {
  for (const k of ENV) {
    if (gemerkt[k] === undefined) delete process.env[k];
    else process.env[k] = gemerkt[k];
  }
});

const BOGEN = { health: 60, stamina: 60, will: 60, determination: 60, dexterity: 60, awareness: 60, speed: 60, power: 60, intelligence: 60, charisma: 60, spirit: 60, torment: 40 };

function spieler(id: string): Player {
  return {
    id,
    name: id,
    rating: 60,
    marketValue: 20,
    className: "Hero",
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 60, spe: 60, men: 60, soc: 60 },
    disciplineRatings: {},
    fatigue: 0,
    form: 50,
    potential: 50,
    attributeSheetStats: { ...BOGEN },
  } as unknown as Player;
}

const leiden = (teil: Partial<PlayerLeidenRecord> = {}): PlayerLeidenRecord => ({
  id: "grobmotorik",
  stufe: 2,
  start: 2,
  seit: { seasonId: "season-1", matchdayId: "md-1" },
  ausloeser: "Folge von „Kreuzbandriss“.",
  dauer: 6,
  rest: 6,
  ...teil,
});

const TEAMS = 40;
const JE_TEAM = 12;
const SPIELTAGE = 20;

function liga(): GameState {
  const teams: Team[] = [];
  const players: Player[] = [];
  const rosters: RosterEntry[] = [];
  for (let t = 0; t < TEAMS; t += 1) {
    const teamId = `T-${t}`;
    teams.push({ teamId, shortCode: teamId, name: teamId, humanControlled: false } as unknown as Team);
    for (let p = 0; p < JE_TEAM; p += 1) {
      const playerId = `p-${t}-${p}`;
      players.push(spieler(playerId));
      rosters.push({ id: `r-${t}-${p}`, teamId, playerId, joinedSeasonId: "season-1" } as unknown as RosterEntry);
    }
  }
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 1, matchdayIds: Array.from({ length: SPIELTAGE }, (_, i) => `md-${i + 1}`) },
    matchdayState: { matchdayId: "md-1" },
    disciplines: [],
    teams,
    players,
    rosters,
    seasonState: {
      seasonId: "season-1",
      spielerLeiden: { version: 1, modus: "neu", ursprung: "neu", seit: { seasonId: "season-1" } },
      injuryEvents: [],
      matchdayResults: [],
      playerDisciplinePerformances: [],
      disciplineResults: [],
      playerAvailabilityState: [],
    },
  } as unknown as GameState;
}

const scope = (n: number, saveId = "s") => ({ saveId, seasonId: "season-1", matchdayId: `md-${n}` });

/** Ein Spieltag Ligaleben: Einsätze (drei je Team sitzen immer), Ergebnisse, rund 8 % Verletzungen in der Verteilung 70/23,5/5/1,5. */
function spiele(gs: GameState, n: number): GameState {
  const matchdayId = `md-${n}`;
  const resultId = `res-${n}`;
  const leistungen: unknown[] = [];
  const ergebnisse: unknown[] = [];
  const verletzungen: unknown[] = [];
  let zaehler = n;
  const wurf = () => ((zaehler = (zaehler * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let t = 0; t < TEAMS; t += 1) {
    const teamId = `T-${t}`;
    ergebnisse.push({ matchdayResultId: resultId, teamId, disciplineId: "football", teamPoints: (t + n) % 2 === 0 ? 3 : 0 });
    for (let p = 0; p < 9; p += 1) {
      const playerId = `p-${t}-${p}`;
      leistungen.push({ matchdayResultId: resultId, teamId, playerId, disciplineId: n % 5 === 0 && p < 4 ? "breaking" : "football" });
      if (wurf() < 0.08) {
        const s = wurf();
        const schwere = s < 0.7 ? "leicht" : s < 0.935 ? "mittel" : s < 0.985 ? "schwer" : "sehr_schwer";
        verletzungen.push({ seasonId: "season-1", matchdayId, playerId, teamId, result: "injured", schwere, art: "knieband", diagnose: null });
      }
    }
  }
  const alt = gs.seasonState;
  return {
    ...gs,
    matchdayState: { ...gs.matchdayState, matchdayId },
    seasonState: {
      ...alt,
      matchdayResults: [...(alt.matchdayResults ?? []), { id: resultId, seasonId: "season-1", matchdayId }],
      playerDisciplinePerformances: [...(alt.playerDisciplinePerformances ?? []), ...leistungen],
      disciplineResults: [...(alt.disciplineResults ?? []), ...ergebnisse],
      injuryEvents: [...(alt.injuryEvents ?? []), ...verletzungen],
    },
  } as unknown as GameState;
}

describe("Abzug-Konto", () => {
  it("gibt genau das Abgezogene zurück, auch wenn dazwischen trainiert wurde", () => {
    const ab = setzeAttributAbzug(spieler("a"), "leiden", "leiden:grobmotorik", { will: 7.5 });
    expect(ab.attributeSheetStats!.will).toBe(52.5);
    const trainiert = { ...ab, attributeSheetStats: { ...ab.attributeSheetStats!, will: 54 } } as Player;
    const zurueck = gibAbzuegeZurueck(trainiert, "leiden");
    expect(zurueck.attributeSheetStats!.will).toBe(61.5);
    expect(zurueck.attributAbzuege).toBeUndefined();
  });

  it("derselbe Zielwert ändert nichts", () => {
    const ab = setzeAttributAbzug(spieler("a"), "leiden", "r", { will: 5 });
    expect(setzeAttributAbzug(ab, "leiden", "r", { will: 5 })).toBe(ab);
  });
});

describe("Buchung je Spieltag", () => {
  it("im Ligaschnitt rund 25 neue Fälle je Saison, fast alle mit Anlass", () => {
    let faelle = 0;
    let ohneAnlass = 0;
    for (const saat of ["a", "b", "c"]) {
      let gs = liga();
      for (let n = 1; n <= SPIELTAGE; n += 1) {
        gs = bucheLeidenNachSpieltag(spiele(gs, n), scope(n, saat));
        for (const e of gs.seasonState.leidenEreignisse ?? []) {
          if (e.art !== "neu" || e.matchdayId !== `md-${n}`) continue;
          faelle += 1;
          expect(e.ausloeser).toBeTruthy();
          if (e.ausloeser === "Ohne erkennbaren Anlass.") ohneAnlass += 1;
        }
      }
    }
    expect(faelle / 3).toBeGreaterThan(15);
    expect(faelle / 3).toBeLessThan(40);
    expect(ohneAnlass / faelle).toBeLessThan(0.15);
  }, 60_000);

  it("wirkt auf Attribute, Training und Moral, heilt und gibt alles zurück", () => {
    let gs = liga();
    gs.players[0] = { ...gs.players[0]!, leiden: [leiden({ start: 1, stufe: 1, dauer: 2, rest: 2 })] };
    gs = bucheLeidenNachSpieltag(gs, scope(1));
    let p = gs.players[0]!;
    expect(p.attributeSheetStats!.speed).toBeLessThan(60);
    expect(leidenTrainingsFaktor(p)).toBeLessThan(1);
    expect(leidenMoralZeilen(p)).toHaveLength(1);
    gs = bucheLeidenNachSpieltag({ ...gs, matchdayState: { ...gs.matchdayState, matchdayId: "md-2" } }, scope(2));
    p = gs.players[0]!;
    expect(p.leiden).toBeUndefined();
    expect(p.leidenFrueher).toEqual(["grobmotorik"]);
    expect(p.attributAbzuege).toBeUndefined();
    expect(p.attributeSheetStats!.speed).toBe(60);
    expect((gs.seasonState.leidenEreignisse ?? []).some((e) => e.art === "geheilt")).toBe(true);
  });

  it("ein schwerer Fall ohne Behandlung heilt nur zur Hälfte", () => {
    let gs = liga();
    gs.players[0] = { ...gs.players[0]!, leiden: [leiden({ start: 3, stufe: 3, dauer: 8, rest: 8 })] };
    for (let n = 1; n <= 12; n += 1) gs = bucheLeidenNachSpieltag(gs, scope(n));
    expect(gs.players[0]!.leiden?.find((l) => l.id === "grobmotorik")?.rest).toBe(4);
  });

  it("bucht denselben Spieltag nur einmal", () => {
    const einmal = bucheLeidenNachSpieltag(spiele(liga(), 1), scope(1));
    expect(bucheLeidenNachSpieltag(einmal, scope(1))).toBe(einmal);
  });

  it("der Rückweg entfernt Leiden und gibt die Attribute zurück", () => {
    let gs = liga();
    gs.players[0] = { ...gs.players[0]!, leiden: [leiden()] };
    gs = bucheLeidenNachSpieltag(gs, scope(1));
    expect(gs.players[0]!.attributeSheetStats!.speed).toBeLessThan(60);
    process.env.OLY_SPIELER_LEIDEN = "aus";
    gs = bucheLeidenNachSpieltag(gs, scope(2));
    expect(gs.players[0]!.leiden).toBeUndefined();
    expect(gs.players[0]!.attributeSheetStats!.speed).toBe(60);
  });
});

describe("Anzeige und Nebel", () => {
  const mitLeiden = () => {
    const gs = liga();
    gs.players[0] = { ...gs.players[0]!, leiden: [leiden()] };
    return bucheLeidenNachSpieltag(gs, scope(1));
  };

  it("der eigene Klub sieht Anlass, Abzug und Behandlung", () => {
    const a = leidenAnsichtFuer(mitLeiden(), "p-0-0", "T-0");
    expect(a.art).toBe("bekannt");
    if (a.art !== "bekannt") return;
    expect(a.voll).toBe(true);
    expect(a.eintraege[0]!.ausloeser).toContain("Kreuzbandriss");
    expect(a.eintraege[0]!.attribute).toMatch(/−/);
    expect(a.eintraege[0]!.behandlung).toBeTruthy();
  });

  it("ein fremder, ungescouteter Spieler verrät nichts", () => {
    expect(leidenAnsichtFuer(mitLeiden(), "p-0-0", "T-1").art).toBe("nichts");
    expect(leidenAnsichtFuer(mitLeiden(), "p-0-0", null).art).toBe("nichts");
  });

  it("das Postfach bekommt nur die eigenen Fälle", () => {
    const gs = mitLeiden();
    const ereignis = { id: "e1", seasonId: "season-1", matchdayId: "md-1", playerId: "p-0-0", teamId: "T-0", leidenId: "grobmotorik" as const, stufe: 2 as const, art: "neu" as const, ausloeser: "Folge von „Kreuzbandriss“." };
    const mit = { ...gs, seasonState: { ...gs.seasonState, leidenEreignisse: [ereignis] } };
    const [meldung] = buildLeidenMeldungen({ saveId: "s", gameState: mit, teamId: "T-0", createdAt: "x" });
    expect(meldung).toMatchObject({ ctaLabel: "Akte öffnen", targetView: "playerProfile", targetParams: { player: "p-0-0", tab: "career" } });
    expect(buildLeidenMeldungen({ saveId: "s", gameState: mit, teamId: "T-1", createdAt: "x" })).toHaveLength(0);
  });
});
