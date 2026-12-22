import { describe, expect, it } from "vitest";
import {
  bedarfNeuerFiguren,
  erzeugeNachwuchs,
  jahrgangGroesse,
  nachwuchsZumSaisonwechsel,
  vereinslose,
  vergisseMitKlub,
  zaehleVereinslose,
} from "@/lib/nachwuchs/nachwuchs-reserve";
import { nachwuchsIdentitaet } from "@/lib/nachwuchs/nachwuchs-identitaet";
import { istNachwuchsFigur, NACHWUCHS_ZAHLEN } from "@/lib/nachwuchs/nachwuchs-zahlen";
import { strom } from "@/lib/alter/lebenslauf";
import { POTENTIAL_MODEL_VERSION } from "@/lib/progression/player-potential-service";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

const ATTR = ["power", "health", "determination", "stamina", "intelligence", "awareness", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;

function spieler(id: string, wert: number): Player {
  const sheet = Object.fromEntries(ATTR.map((a, i) => [a, wert + (i % 4) * 3]));
  return {
    id,
    name: `Spieler ${id}`,
    rating: wert,
    marketValue: 10,
    salaryDemand: 1,
    className: "Tank",
    race: "Elf",
    alignment: "N",
    gender: "f",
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
    fatigue: 0,
    form: 0,
    potential: wert + 10,
  } as unknown as Player;
}

/** Saison 2, zwei Teams mit je einem Spieler, 30 Vereinslose; `regel` schaltet Nachwuchs und Karriereende. */
function spielstand(regel: boolean): GameState {
  const stempel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  const players = [spieler("k1", 60), spieler("k2", 55), ...Array.from({ length: 30 }, (_, i) => spieler(`frei${String(i).padStart(2, "0")}`, 30 + i))];
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", name: "Season 2", matchdayIds: ["season-2-md-1"] },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: [],
      standings: {},
      alterRegel: stempel,
      ...(regel ? { nachwuchsReserve: stempel, karriereEnde: stempel } : {}),
      karriereBuch: { seasonId: "season-1", saison: 1, spieltag: 10, entscheidungen: [], ausgefuehrt: true, wiedergeboren: false },
    },
    matchdayState: {},
    disciplines: [],
    teams: [{ teamId: "T1" }, { teamId: "T2" }],
    teamIdentities: [],
    players,
    rosters: [
      { id: "r1", teamId: "T1", playerId: "k1", contractLength: 1, salary: 1, upkeep: 1 },
      { id: "r2", teamId: "T2", playerId: "k2", contractLength: 2, salary: 1, upkeep: 1 },
    ],
    playerLifecycle: players.map((p) => ({ playerId: p.id, alterBasis: 25, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 32, abbauTempo: 0.045, karriereEnde: 34, leben: 1 })),
    playerPotential: players.map((p) => ({ playerId: p.id, potentialBand: "medium", hiddenPotentialScore: 60, confidence: 1, source: "generated", modelVersion: POTENTIAL_MODEL_VERSION })),
    playerBaselines: [],
    logs: [],
  } as unknown as GameState;
}

describe("nachwuchs-reserve: neue Figuren", () => {
  it("legt Figuren mit 18 bis 20 ohne Vertrag an, mit eigenem Potenzial, deterministisch", () => {
    const gs = spielstand(true);
    const a = erzeugeNachwuchs("spiel-a", gs, 40);
    const b = erzeugeNachwuchs("spiel-a", gs, 40);
    expect(a.ids).toEqual(b.ids);
    expect(a.ids.length).toBe(40);
    expect(new Set(a.gameState.players.map((p) => p.name.toLowerCase())).size).toBe(a.gameState.players.length);
    for (const id of a.ids) {
      expect(istNachwuchsFigur(id)).toBe(true);
      const lauf = a.gameState.playerLifecycle!.find((l) => l.playerId === id)!;
      expect(lauf.basisSaison).toBe(2);
      expect(lauf.alterBasis).toBeGreaterThanOrEqual(18);
      expect(lauf.alterBasis).toBeLessThanOrEqual(20);
      const pot = a.gameState.playerPotential!.find((r) => r.playerId === id)!;
      expect(pot.modelVersion).toBe(POTENTIAL_MODEL_VERSION);
      expect(a.gameState.rosters.some((r) => r.playerId === id)).toBe(false);
      const p = a.gameState.players.find((x) => x.id === id)!;
      for (const attr of ATTR) expect(pot.hiddenAttributeCeiling![attr]!).toBeGreaterThanOrEqual(p.attributeSheetStats![attr]!);
    }
    expect(a.gameState.playerBaselines!.length).toBe(40);
    // Zweiter Jahrgang: andere Kennungen, fortlaufend.
    const c = erzeugeNachwuchs("spiel-a", a.gameState, 5);
    expect(c.ids.some((id) => a.ids.includes(id))).toBe(false);
  });

  it("gelieferte Figuren gehen vor, sonst Name aus der Liste ohne Bild", () => {
    const belegt = new Set<string>();
    const geliefert = [{ name: "Vexael", portrait: "/portraits/vexael.jpg", race: "Demon" }];
    const erste = nachwuchsIdentitaet({ nummer: 0, race: "Elf", gender: "m", rnd: strom(1), belegt, geliefert });
    expect(erste).toEqual({ name: "Vexael", portraitPfad: "/portraits/vexael.jpg", race: "Demon", gender: "m" });
    const zweite = nachwuchsIdentitaet({ nummer: 1, race: "Elf", gender: "m", rnd: strom(2), belegt, geliefert });
    expect(zweite.portraitPfad).toBeNull();
    expect(zweite.name.split(" ").length).toBeGreaterThan(1);
  });
});

describe("nachwuchs-reserve: Bedarf und Vereinslose", () => {
  it("Bedarf = Ziel minus (frei minus offene Plaetze)", () => {
    // 30 frei, zwei Teams mit Wunschkader 10 und je 1 Spieler: 18 offene Plaetze.
    expect(bedarfNeuerFiguren(spielstand(true))).toBe(NACHWUCHS_ZAHLEN.freiZiel - (30 - 18));
  });

  it("kleine Luecke sofort, grosse ueber etwa drei Wechsel", () => {
    expect(jahrgangGroesse(0)).toBe(0);
    expect(jahrgangGroesse(266)).toBe(266);
    let luecke = 866;
    const jahrgaenge: number[] = [];
    while (luecke > 0) {
      jahrgaenge.push(jahrgangGroesse(luecke));
      luecke -= jahrgaenge.at(-1)!;
    }
    expect(jahrgaenge).toEqual([300, 300, 266]);
    expect(jahrgangGroesse(1500)).toBe(500);
  });

  it("erst der zweite Saisonwechsel ohne Klub fuehrt ins Karriereende; ein Klub setzt zurueck", () => {
    const eins = zaehleVereinslose(spielstand(true));
    expect(eins.enden).toBe(0);
    expect(Object.keys(eins.gameState.seasonState.vereinslosSeit!).length).toBe(30);
    // Saisonmitte: frei00 hat jetzt einen Klub.
    const mitte = vergisseMitKlub({ ...eins.gameState, rosters: [...eins.gameState.rosters, { id: "r3", teamId: "T1", playerId: "frei00" }] } as unknown as GameState);
    expect(mitte.seasonState.vereinslosSeit!.frei00).toBeUndefined();
    const zwei = zaehleVereinslose({ ...mitte, seasonState: { ...mitte.seasonState, karriereBuch: { ...mitte.seasonState.karriereBuch!, wiedergeboren: false, entscheidungen: [] } } });
    expect(zwei.enden).toBe(29);
    expect(zwei.gameState.seasonState.karriereBuch!.entscheidungen.every((e) => e.grund === "vereinslos" && e.ende)).toBe(true);
    expect(zwei.gameState.seasonState.vereinslosSeit!.k1).toBeUndefined();
  });
});

describe("nachwuchs-reserve: Saisonwechsel", () => {
  it("ohne Regel bleibt die Spielerzahl gleich", () => {
    const gs = spielstand(false);
    expect(nachwuchsZumSaisonwechsel("spiel-a", gs).players.length).toBe(gs.players.length);
  });

  it("mit Regel kommen Figuren dazu, nur einmal je Saison, und jede hat eine Forderung", () => {
    const gs = spielstand(true);
    const nach = nachwuchsZumSaisonwechsel("spiel-a", gs);
    expect(nach.players.length).toBeGreaterThan(gs.players.length);
    expect(vereinslose(nach).length).toBe(30 + nach.seasonState.nachwuchsBuch!.neu);
    expect(nach.players.filter((p) => istNachwuchsFigur(p.id)).every((p) => p.salaryDemand > 0)).toBe(true);
    expect(nachwuchsZumSaisonwechsel("spiel-a", nach).players.length).toBe(nach.players.length);
  });
});
