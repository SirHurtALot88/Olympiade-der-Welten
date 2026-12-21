import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { entscheideKarriereEnden, fuehreKarriereEndenAus, karriereendenZeigen } from "@/lib/alter/karriere-ende";
import { baueKarriereendenKarte, baueKarriereendenUebersicht } from "@/lib/alter/karriereenden-uebersicht";
import { SEASON_TRANSITION_STEPS } from "@/lib/season/season-transition-steps";
import { getPhaseAfterStep } from "@/lib/season/season-transition-chain";
import type { GameState, Player, PlayerLifecycleRecord } from "@/lib/data/olyDataTypes";

const ATTR = ["power", "health", "determination", "stamina", "intelligence", "awareness", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;

function spieler(id: string, wert: number): Player {
  const sheet = Object.fromEntries(ATTR.map((a, i) => [a, wert + (i % 4) * 3])) as Record<(typeof ATTR)[number], number>;
  return {
    id,
    name: `Spieler ${id}`,
    rating: wert,
    marketValue: 10,
    salaryDemand: 1,
    className: "Kaempfer",
    race: "Human",
    alignment: "neutral",
    gender: "m",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: wert, spe: wert, men: wert, soc: wert },
    attributeSheetStats: sheet,
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    fatigue: 3,
    form: 0,
    potential: wert + 10,
  } as unknown as Player;
}

function lauf(playerId: string, alterBasis: number, karriereEnde: number, extra: Partial<PlayerLifecycleRecord> = {}): PlayerLifecycleRecord {
  return { playerId, alterBasis, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: karriereEnde - 2, abbauTempo: 0.045, karriereEnde, leben: 1, ...extra };
}

function stempel(feld: string) {
  return { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ...(feld === "karriereEnde" ? { ursprung: "neu" } : {}) };
}

/** 20 Spieltage, `gebucht` davon gewertet; drei Alte (Karriereende erreicht), ein Junger. */
function spielstand(gebucht: number): GameState {
  const ids = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", matchdayIds: ids },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: ids.slice(0, gebucht).map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
      standings: { T1: { points: 30 }, T2: { points: 10 } },
      karriereEnde: stempel("karriereEnde"),
      alterRegel: stempel("alterRegel"),
    },
    matchdayState: {},
    teams: [{ teamId: "T1" }, { teamId: "T2" }],
    players: [spieler("alt1", 70), spieler("alt2", 55), spieler("pool", 40), spieler("jung", 50)],
    rosters: [
      { id: "r1", teamId: "T1", playerId: "alt1", contractLength: 1, salary: 5, upkeep: 5 },
      { id: "r2", teamId: "T2", playerId: "alt2", contractLength: 2, salary: 3, upkeep: 3 },
      { id: "r3", teamId: "T2", playerId: "jung", contractLength: 2, salary: 3, upkeep: 3 },
    ],
    playerLifecycle: [lauf("alt1", 36, 34), lauf("alt2", 35, 35), lauf("pool", 40, 38), lauf("jung", 22, 36)],
    playerPotential: [
      { playerId: "alt1", potentialBand: "high", hiddenPotentialScore: 80, confidence: 1, source: "generated", hiddenAttributeCeiling: Object.fromEntries(ATTR.map((a) => [a, 90])) },
      { playerId: "alt2", potentialBand: "medium", hiddenPotentialScore: 60, confidence: 1, source: "generated" },
      { playerId: "pool", potentialBand: "low", hiddenPotentialScore: 45, confidence: 1, source: "generated" },
      { playerId: "jung", potentialBand: "medium", hiddenPotentialScore: 70, confidence: 1, source: "generated" },
    ],
    logs: [],
    schattenWelt: { version: 1, angelegtNach: 0, letzterAbschluss: 0, verlauf: [], teams: [{ id: "AUR-1-01", k: "AUR", liga: 1, kasse: 0, spieler: [{ p: "pool", g: 1, e: 2 }, { p: "andere", g: 1, e: 2 }] }] },
  } as unknown as GameState;
}


const ENV = ["OLY_KARRIERE_ENDE", "NEXT_PUBLIC_OLY_KARRIERE_ENDE"] as const;
const gemerkt: Record<string, string | undefined> = {};

describe("Karriereenden-Uebersicht", () => {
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

  it("der Schritt Karriereenden steht nach der Entwicklung und vor den Vertraegen", () => {
    const i = SEASON_TRANSITION_STEPS.indexOf("karriereenden" as never);
    expect(i).toBeGreaterThan(-1);
    expect(SEASON_TRANSITION_STEPS[i - 1]).toBe("player_development");
    expect(SEASON_TRANSITION_STEPS[i + 1]).toBe("season_end_management");
    expect(getPhaseAfterStep("player_development")).toBe("karriereenden");
    expect(getPhaseAfterStep("karriereenden" as never)).toBe("season_end_management");
  });

  it("ohne Buch zeigt der Schritt nichts, mit Karriereenden schon", () => {
    const vorher = spielstand(10);
    expect(karriereendenZeigen(vorher)).toBe(false);
    expect(baueKarriereendenUebersicht(vorher, "T1")).toBeNull();
    const nach = entscheideKarriereEnden("save-u", vorher);
    const buch = nach.seasonState.karriereBuch!;
    // Entscheidung fest auf "Ende" setzen, damit der Test nicht vom Zufall abhaengt.
    for (const e of buch.entscheidungen) e.ende = true;
    expect(karriereendenZeigen(nach)).toBe(true);
  });

  it("baut Zeilen, Welten, Teams und die Karte; Gruende und Chance nur fuer das eigene Team", () => {
    let gs = entscheideKarriereEnden("save-u", spielstand(10));
    for (const e of gs.seasonState.karriereBuch!.entscheidungen) e.ende = true;
    gs = fuehreKarriereEndenAus("save-u", gs);
    gs = { ...gs, disciplines: [] } as unknown as GameState;
    const modell = baueKarriereendenUebersicht(gs, "T1")!;
    expect(modell).toBeTruthy();
    expect(modell.zeilen.map((z) => z.playerId).sort()).toEqual(["alt1", "alt2", "pool"]);
    const alt1 = modell.zeilen.find((z) => z.playerId === "alt1")!;
    const alt2 = modell.zeilen.find((z) => z.playerId === "alt2")!;
    const pool = modell.zeilen.find((z) => z.playerId === "pool")!;
    expect(alt1.welt).toBe("OLY");
    expect(alt1.eigen).toBe(true);
    expect(alt2.eigen).toBe(false);
    expect(alt2.chance).toBeNull();
    expect(pool.welt).toBe("AUR");
    expect(modell.kennzahlen.karriereenden).toBe(3);
    expect(modell.kennzahlen.olympiade).toBe(2);
    expect(modell.kennzahlen.meinTeam).toBe(1);
    expect(modell.welten.find((w) => w.id === "alle")!.anzahl).toBe(3);
    expect(modell.teams.length).toBe(2);
    expect(modell.meinTeam?.abgaenge.length).toBe(1);
    const fremd = baueKarriereendenKarte(gs, alt2);
    expect(fremd.gruende).toEqual([]);
  });
});
