import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { KARRIERE_ZAHLEN,
  entscheideKarriereEnden,
  fuehreKarriereEndenAus,
  gebeWiedergeburten,
  istLetzteSaison,
  karriereBuchVon,
  neueAttribute,
  originalForm,
  weiterChance, } from "@/lib/alter/karriere-ende";
import { schnittAufEchteSkala } from "@/lib/resolve/attribut-skala";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { reinerSchnitt } from "@/lib/training/wachstums-kurve";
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

describe("karriere-ende: Chance", () => {
  const basis = { zusatzJahre: 0, verlauf: "regel" as const, ehrgeiz: 50, professionalitaet: 50, verletzt: false, teamDrittel: null };
  it("sinkt mit jedem Zusatzjahr, bleibt aber immer ueber 0 (kein festes Hoechstalter)", () => {
    const chancen = [0, 1, 2, 3, 6, 12].map((zusatzJahre) => weiterChance({ ...basis, zusatzJahre }));
    for (let i = 1; i < chancen.length; i += 1) expect(chancen[i]!).toBeLessThan(chancen[i - 1]!);
    expect(chancen[0]).toBeCloseTo(KARRIERE_ZAHLEN.weiterBasis, 2);
    expect(chancen[chancen.length - 1]).toBeGreaterThanOrEqual(KARRIERE_ZAHLEN.minimum);
  });
  it("Ehrgeiz, Professionalitaet und Dauerlaeufer heben sie, Verletzung und Fruehabbau senken sie", () => {
    const mitte = weiterChance(basis);
    expect(weiterChance({ ...basis, ehrgeiz: 100 })).toBeGreaterThan(mitte);
    expect(weiterChance({ ...basis, professionalitaet: 100 })).toBeGreaterThan(mitte);
    expect(weiterChance({ ...basis, verlauf: "dauerlaeufer" })).toBeGreaterThan(mitte);
    expect(weiterChance({ ...basis, verletzt: true })).toBeLessThan(mitte);
    expect(weiterChance({ ...basis, verlauf: "fruehabbau" })).toBeLessThan(mitte);
    expect(weiterChance({ ...basis, teamDrittel: "oben" })).toBeGreaterThan(mitte);
  });
  it("bleibt in den Grenzen", () => {
    const hoch = weiterChance({ ...basis, ehrgeiz: 100, professionalitaet: 100, verlauf: "dauerlaeufer", teamDrittel: "oben" });
    expect(hoch).toBeLessThanOrEqual(KARRIERE_ZAHLEN.maximum);
  });
});

describe("karriere-ende: Entscheidung am Spieltag 10", () => {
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

  it("vor der Saisonmitte nichts, danach genau einmal, nur fuer Spieler am Karriereende-Alter", () => {
    const frueh = spielstand(9);
    expect(entscheideKarriereEnden("save-a", frueh)).toBe(frueh);
    const mitte = spielstand(10);
    const nach = entscheideKarriereEnden("save-a", mitte);
    const buch = karriereBuchVon(nach)!;
    expect(buch).toBeTruthy();
    expect(buch.spieltag).toBe(10);
    expect(buch.entscheidungen.map((e) => e.playerId).sort()).toEqual(["alt1", "alt2", "pool"]);
    const alt1 = buch.entscheidungen.find((e) => e.playerId === "alt1")!;
    expect(alt1.alter).toBe(36);
    expect(alt1.zusatzJahre).toBe(2);
    expect(alt1.teamId).toBe("T1");
    expect(buch.entscheidungen.find((e) => e.playerId === "pool")!.teamId).toBeNull();
    expect(buch.entscheidungen.find((e) => e.playerId === "alt2")!.zusatzJahre).toBe(0);
    expect(entscheideKarriereEnden("save-a", nach)).toBe(nach);
  });

  it("deterministisch je Spielstand-Kennung, andere Kennung darf anders ziehen", () => {
    const a = karriereBuchVon(entscheideKarriereEnden("save-a", spielstand(10)))!;
    const b = karriereBuchVon(entscheideKarriereEnden("save-a", spielstand(10)))!;
    expect(b.entscheidungen).toEqual(a.entscheidungen);
    const viele = Array.from({ length: 40 }, (_, i) => karriereBuchVon(entscheideKarriereEnden(`s${i}`, spielstand(10)))!.entscheidungen.filter((e) => e.ende).length);
    expect(new Set(viele).size).toBeGreaterThan(1);
  });

  it("ohne Stempel, Notbremse oder Alter-Regel keine Entscheidung", () => {
    const alt = spielstand(10);
    (alt.seasonState as { karriereEnde?: unknown }).karriereEnde = { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] };
    expect(entscheideKarriereEnden("save-a", alt)).toBe(alt);
    const ohneAlter = spielstand(10);
    (ohneAlter.seasonState as { alterRegel?: unknown }).alterRegel = { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] };
    expect(entscheideKarriereEnden("save-a", ohneAlter)).toBe(ohneAlter);
    process.env.OLY_KARRIERE_ENDE = "alt-sofort";
    const sofort = spielstand(10);
    expect(entscheideKarriereEnden("save-a", sofort)).toBe(sofort);
  });

  it("istLetzteSaison liest die Entscheidung", () => {
    const nach = entscheideKarriereEnden("save-a", spielstand(10));
    const buch = karriereBuchVon(nach)!;
    for (const e of buch.entscheidungen) expect(istLetzteSaison(nach, e.playerId)).toBe(e.ende);
    expect(istLetzteSaison(nach, "jung")).toBe(false);
  });
});

function mitFesterEntscheidung(gebucht = 20): GameState {
  const gs = spielstand(gebucht);
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      karriereBuch: {
        seasonId: "season-1",
        saison: 1,
        spieltag: 10,
        ausgefuehrt: false,
        wiedergeboren: false,
        entscheidungen: [
          { playerId: "alt1", teamId: "T1", alter: 36, zusatzJahre: 2, chance: 0.2, ende: true },
          { playerId: "alt2", teamId: "T2", alter: 35, zusatzJahre: 0, chance: 0.4, ende: false },
          { playerId: "pool", teamId: null, alter: 40, zusatzJahre: 2, chance: 0.2, ende: true },
        ],
      },
    },
  } as GameState;
}

describe("karriere-ende: Ausfuehrung am Saisonende", () => {
  it("Karriereenden verlassen Kader und Auslandsklub ohne Zahlung, die anderen bleiben", () => {
    const gs = mitFesterEntscheidung();
    const nach = fuehreKarriereEndenAus("save-a", gs);
    expect(nach.rosters.map((r) => r.playerId).sort()).toEqual(["alt2", "jung"]);
    expect(nach.schattenWelt!.teams[0]!.spieler.map((v) => v.p)).toEqual(["andere"]);
    expect(karriereBuchVon(nach)!.ausgefuehrt).toBe(true);
    const ereignisse = nach.seasonState.contractEvents ?? [];
    expect(ereignisse).toHaveLength(1);
    expect(ereignisse[0]).toMatchObject({ playerId: "alt1", teamId: "T1", exitValue: 0, newLength: 0, decisionReason: "karriere_ende" });
    expect(nach.teams).toEqual(gs.teams);
    expect(fuehreKarriereEndenAus("save-a", nach)).toBe(nach);
  });

  it("holt eine verpasste Entscheidung am Saisonende nach", () => {
    const nach = fuehreKarriereEndenAus("save-a", spielstand(20));
    const buch = karriereBuchVon(nach)!;
    expect(buch.ausgefuehrt).toBe(true);
    expect(buch.entscheidungen.length).toBe(3);
    const ende = new Set(buch.entscheidungen.filter((e) => e.ende).map((e) => e.playerId));
    expect(nach.rosters.some((r) => ende.has(r.playerId))).toBe(false);
  });
});

describe("karriere-ende: Wiedergeburt zum Saisonwechsel", () => {
  function naechsteSaison(): GameState {
    const gs = fuehreKarriereEndenAus("save-a", mitFesterEntscheidung());
    return { ...gs, season: { ...gs.season, id: "season-2", name: "Season 2" }, seasonState: { ...gs.seasonState, seasonId: "season-2" } } as GameState;
  }

  it("gleicher Spieler, Leben 2, Alter 18, Start 55 bis 72 % des neuen Potenzials, Potenzial hoechstens 95", () => {
    const { gameState, ids } = gebeWiedergeburten("save-a", naechsteSaison());
    expect(ids.sort()).toEqual(["alt1", "pool"]);
    for (const id of ids) {
      const lauf = gameState.playerLifecycle!.find((l) => l.playerId === id)!;
      expect(lauf.leben).toBe(2);
      expect(lauf.alterBasis).toBe(18);
      expect(lauf.basisSaison).toBe(2);
      expect(lauf.fruehere).toHaveLength(1);
      expect(lauf.fruehere![0]).toMatchObject({ leben: 1, saison: 1 });
      const p = gameState.players.find((x) => x.id === id)!;
      expect(p.name).toBe(`Spieler ${id}`);
      const pot = gameState.playerPotential!.find((r) => r.playerId === id)!.hiddenPotentialScore!;
      expect(pot).toBeLessThanOrEqual(KARRIERE_ZAHLEN.potenzialMax);
      expect(pot).toBeGreaterThanOrEqual(KARRIERE_ZAHLEN.potenzialMin);
      const start = gesamtwertAusAttributen(p.attributeSheetStats as never);
      expect(start / pot).toBeGreaterThan(KARRIERE_ZAHLEN.startVon - 0.06);
      expect(start / pot).toBeLessThan(KARRIERE_ZAHLEN.startBis + 0.06);
      expect(p.fatigue).toBe(0);
    }
    const alt1Vorher = naechsteSaison().playerPotential!.find((r) => r.playerId === "alt1")!;
    expect(Math.abs(gameState.playerPotential!.find((r) => r.playerId === "alt1")!.hiddenPotentialScore! - alt1Vorher.hiddenPotentialScore!)).toBeLessThanOrEqual(KARRIERE_ZAHLEN.potenzialStreuung + 8);
    // Unbeteiligte bleiben dieselbe Referenz.
    const vorher = naechsteSaison();
    const nachher = gebeWiedergeburten("save-a", vorher).gameState;
    expect(nachher.players.find((p) => p.id === "jung")).toBe(vorher.players.find((p) => p.id === "jung"));
    expect(nachher.playerLifecycle!.find((l) => l.playerId === "jung")).toBe(vorher.playerLifecycle!.find((l) => l.playerId === "jung"));
    expect(karriereBuchVon(nachher)).toBeNull();
    expect(nachher.seasonState.karriereBuch!.wiedergeboren).toBe(true);
  });

  it("Teil herz: die Klub-Bindung des alten Lebens endet mit ihm", () => {
    const gs = naechsteSaison();
    const paar = { f: 40, b: 40, s: 5, von: 1, weg: null, log: [] };
    const mit = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        menschenRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: ["herz"] },
        klubBuch: { version: 1, paare: { alt1: { T1: paar }, jung: { T2: paar } }, saisons: [], abschiede: [], moral: {} },
      },
    } as unknown as GameState;
    expect(Object.keys(gebeWiedergeburten("save-a", mit).gameState.seasonState.klubBuch!.paare)).toEqual(["jung"]);
  });

  it("idempotent, deterministisch und nur nach der Ausfuehrung", () => {
    const erst = gebeWiedergeburten("save-a", naechsteSaison());
    expect(gebeWiedergeburten("save-a", erst.gameState).ids).toEqual([]);
    const nochmal = gebeWiedergeburten("save-a", naechsteSaison());
    expect(nochmal.gameState.players.find((p) => p.id === "alt1")!.attributeSheetStats).toEqual(erst.gameState.players.find((p) => p.id === "alt1")!.attributeSheetStats);
    // In derselben Saison (Buch gehoert zur laufenden Saison) und vor der Ausfuehrung: nichts.
    const gleiche = mitFesterEntscheidung();
    expect(gebeWiedergeburten("save-a", gleiche).ids).toEqual([]);
    const nichtAusgefuehrt = { ...naechsteSaison() } as GameState;
    nichtAusgefuehrt.seasonState = { ...nichtAusgefuehrt.seasonState, karriereBuch: { ...nichtAusgefuehrt.seasonState.karriereBuch!, ausgefuehrt: false } };
    expect(gebeWiedergeburten("save-a", nichtAusgefuehrt).ids).toEqual([]);
  });

  describe("unter entwicklungsRegel neu8 (21.12.): Original-Form, Zug 0,5, +-10, Start 62 bis 80 %", () => {
    // alt1: Koerper (Kraft, Gesundheit, Ausdauer, Tempo, Geschick) war urspruenglich stark, im Alter abgebaut; Kopf hat gehalten.
    const KOERPER = ["power", "health", "stamina", "speed", "dexterity"] as const;
    function neu8Saison(regel: "neu8" | "neu7"): GameState {
      const gs = fuehreKarriereEndenAus("save-a", mitFesterEntscheidung());
      const alt1 = gs.players.find((p) => p.id === "alt1")!;
      const abgebaut = { ...(alt1.attributeSheetStats as Record<string, number>) };
      for (const a of KOERPER) abgebaut[a] = 20;
      const decke = Object.fromEntries(ATTR.map((a) => [a, (KOERPER as readonly string[]).includes(a) ? 90 : 60]));
      return {
        ...gs,
        season: { ...gs.season, id: "season-2", name: "Season 2" },
        seasonState: { ...gs.seasonState, seasonId: "season-2", entwicklungsRegel: { seasonId: "season-2", regel } },
        players: gs.players.map((p) => (p.id === "alt1" ? { ...p, attributeSheetStats: abgebaut } : p)),
        playerPotential: gs.playerPotential!.map((r) => (r.playerId === "alt1" ? { ...r, hiddenAttributeCeiling: decke } : r)),
      } as unknown as GameState;
    }
    const koerperSchnitt = (gs: GameState) => {
      const sheet = gs.players.find((p) => p.id === "alt1")!.attributeSheetStats as Record<string, number>;
      return KOERPER.reduce((x, a) => x + sheet[a]!, 0) / KOERPER.length;
    };
    const kopfSchnitt = (gs: GameState) => {
      const sheet = gs.players.find((p) => p.id === "alt1")!.attributeSheetStats as Record<string, number>;
      return (sheet.determination! + sheet.will! + sheet.intelligence!) / 3;
    };

    it("die Form kommt aus den Obergrenzen, nicht aus dem abgebauten Endstand (neu7 rechnet wie bisher mit dem Endstand)", () => {
      const neu = gebeWiedergeburten("save-a", neu8Saison("neu8")).gameState;
      const alt = gebeWiedergeburten("save-a", neu8Saison("neu7")).gameState;
      // neu8: Koerper bleibt der staerkere Teil (Decke 90 gegen 60), neu7: Koerper ist schwach (Endstand 20 gegen 60+).
      expect(koerperSchnitt(neu)).toBeGreaterThan(kopfSchnitt(neu) + 5);
      expect(koerperSchnitt(alt)).toBeLessThan(kopfSchnitt(alt));
      expect(koerperSchnitt(neu)).toBeGreaterThan(koerperSchnitt(alt) + 15);
    });

    it("Start 62 bis 80 % des neuen Potenzials, Zug 0,5 zum Schnitt, Streuung hoechstens +-10", () => {
      const vorher = neu8Saison("neu8");
      const { gameState, ids } = gebeWiedergeburten("save-a", vorher);
      const schnitt = vorher.playerPotential!.reduce((x, r) => x + (r.hiddenPotentialScore ?? 0), 0) / vorher.playerPotential!.length;
      for (const id of ids) {
        const pot = gameState.playerPotential!.find((r) => r.playerId === id)!.hiddenPotentialScore!;
        const altPot = vorher.playerPotential!.find((r) => r.playerId === id)!.hiddenPotentialScore!;
        const mitte = altPot + KARRIERE_ZAHLEN.neu8.potenzialZug * (schnitt - altPot);
        expect(Math.abs(pot - mitte)).toBeLessThanOrEqual(KARRIERE_ZAHLEN.neu8.potenzialStreuung + 0.5);
        const start = gesamtwertAusAttributen(gameState.players.find((p) => p.id === id)!.attributeSheetStats as never);
        expect(start / pot).toBeGreaterThan(KARRIERE_ZAHLEN.neu8.startVon - 0.06);
        expect(start / pot).toBeLessThan(KARRIERE_ZAHLEN.neu8.startBis + 0.06);
      }
    });

    it("Stempel nachwuchsSchub (29.12.): der Neuanfang startet bei 72 bis 77 % des Grundschnitts", () => {
      const grund = Object.fromEntries(ATTR.map((a) => [a, 60])) as Record<(typeof ATTR)[number], number>;
      const basis = neu8Saison("neu8");
      const mit = {
        ...basis,
        playerBaselines: [{ playerId: "alt1", attributes: grund }],
        seasonState: {
          ...basis.seasonState,
          wachstumsBremse: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
          nachwuchsSchub: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
        },
      } as GameState;
      const neu = gebeWiedergeburten("save-a", mit).gameState.players.find((p) => p.id === "alt1")!.attributeSheetStats as Record<string, number>;
      const anteil = reinerSchnitt(neu) / reinerSchnitt(grund);
      expect(anteil).toBeGreaterThanOrEqual(KARRIERE_ZAHLEN.nachwuchs.startVon - 0.005);
      expect(anteil).toBeLessThanOrEqual(KARRIERE_ZAHLEN.nachwuchs.startBis + 0.005);
    });

    it("Stempel wachstumsBremse: Start bei 58 bis 63 % des Grundschnitts aus der Datenbank, Profil +-5 % (Chris 22.12.)", () => {
      const grund = Object.fromEntries(ATTR.map((a, i) => [a, 60 + (i % 3) * 12])) as Record<(typeof ATTR)[number], number>;
      const grundSchnitt = reinerSchnitt(grund);
      const basis = neu8Saison("neu8");
      const N = 200;
      const ids = Array.from({ length: N }, (_, i) => `g${i}`);
      const mit = {
        ...basis,
        players: [...basis.players, ...ids.map((id) => spieler(id, 90))],
        playerLifecycle: [...basis.playerLifecycle!, ...ids.map((id) => lauf(id, 36, 34))],
        playerPotential: [...basis.playerPotential!, ...ids.map((id) => ({ playerId: id, potentialBand: "medium", hiddenPotentialScore: 99, confidence: 1, source: "generated" }))],
        playerBaselines: ids.map((playerId) => ({ playerId, attributes: grund })),
        seasonState: {
          ...basis.seasonState,
          wachstumsBremse: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
          nachwuchsSchub: { seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }] },
          karriereBuch: { ...basis.seasonState.karriereBuch!, entscheidungen: ids.map((playerId) => ({ playerId, ende: true, alter: 36, teamId: null })) },
        },
      } as unknown as GameState;
      const { gameState, ids: alle } = gebeWiedergeburten("save-a", mit);
      const geboren = ids.filter((id) => alle.includes(id));
      expect(geboren.length).toBeGreaterThan(50);
      const { startVon, startBis } = KARRIERE_ZAHLEN.wachstumsBremse;
      let summe = 0;
      for (const id of geboren) {
        const sheet = gameState.players.find((p) => p.id === id)!.attributeSheetStats as Record<string, number>;
        const anteil = reinerSchnitt(sheet) / grundSchnitt;
        expect(anteil).toBeGreaterThanOrEqual(startVon - 0.005);
        expect(anteil).toBeLessThanOrEqual(startBis + 0.005);
        summe += anteil;
        // Profil: jedes Attribut bleibt beim Anteil des Spielers, +-5 % (nach dem Nachziehen auf den Schnitt hoechstens doppelt).
        for (const a of ATTR) expect(Math.abs(sheet[a]! / grund[a] / anteil - 1)).toBeLessThan(0.11);
      }
      expect(summe / geboren.length).toBeCloseTo(0.605, 2);
    });

    it("gestreckter Spielstand: die Wiedergeburt liegt in ECHTEN Werten bei 58 bis 63 % des Grundschnitts", () => {
      const grund = Object.fromEntries(ATTR.map((a, i) => [a, 66 + (i % 3) * 6])) as Record<(typeof ATTR)[number], number>;
      const grundSchnitt = 72;
      const mittelAlt = [14, 32, 40, 43, 50, 56, 60, 67, 75];
      const mittelNeu = [4, 20, 34, 43, 51, 59, 68, 82, 96];
      const anker = { mittelAlt, mittelNeu, gesamtAlt: mittelAlt, gesamtNeu: mittelNeu, faktor: 1.707 };
      const basis = neu8Saison("neu8");
      const ids = Array.from({ length: 100 }, (_, i) => `s${i}`);
      const mit = {
        ...basis,
        players: [...basis.players, ...ids.map((id) => spieler(id, 90))],
        playerLifecycle: [...basis.playerLifecycle!, ...ids.map((id) => lauf(id, 36, 34))],
        playerPotential: [...basis.playerPotential!, ...ids.map((id) => ({ playerId: id, potentialBand: "medium", hiddenPotentialScore: 70, confidence: 1, source: "generated" }))],
        playerBaselines: ids.map((playerId) => ({ playerId, attributes: grund })),
        seasonState: {
          ...basis.seasonState,
          attributSkala: { seasonId: "season-2", wechsel: [{ ab: null, format: "gestreckt" }], ursprung: "gestreckt" },
          attributSkalaAnker: anker,
          wachstumsBremse: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
          nachwuchsSchub: { seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }] },
          karriereBuch: { ...basis.seasonState.karriereBuch!, entscheidungen: ids.map((playerId) => ({ playerId, ende: true, alter: 36, teamId: null })) },
        },
      } as unknown as GameState;
      expect(schnittAufEchteSkala(mit, 96)).toBeCloseTo(75, 5);
      const { gameState, ids: alle } = gebeWiedergeburten("save-a", mit);
      const geboren = ids.filter((id) => alle.includes(id));
      expect(geboren.length).toBeGreaterThan(50);
      for (const id of geboren) {
        const gespeichert = reinerSchnitt(gameState.players.find((p) => p.id === id)!.attributeSheetStats as never);
        const echt = schnittAufEchteSkala(mit, gespeichert);
        expect(echt / grundSchnitt).toBeGreaterThanOrEqual(KARRIERE_ZAHLEN.wachstumsBremse.startVon - 0.005);
        expect(echt / grundSchnitt).toBeLessThanOrEqual(KARRIERE_ZAHLEN.wachstumsBremse.startBis + 0.005);
      }
    });

    it("Wunderkinder: etwa 0,4 % der Wiedergeburten mit Potenzial 90 bis 99, alle anderen eng, unter neu7 nie", () => {
      const N = 5000;
      const basis = neu8Saison("neu8");
      const ids = Array.from({ length: N }, (_, i) => `w${i}`);
      const gross = {
        ...basis,
        players: [...basis.players, ...ids.map((id) => spieler(id, 60))],
        playerLifecycle: [...basis.playerLifecycle!, ...ids.map((id) => lauf(id, 36, 34))],
        playerPotential: [...basis.playerPotential!, ...ids.map((id) => ({ playerId: id, potentialBand: "medium", hiddenPotentialScore: 65, confidence: 1, source: "generated" }))],
        seasonState: {
          ...basis.seasonState,
          karriereBuch: { ...basis.seasonState.karriereBuch!, entscheidungen: ids.map((id) => ({ playerId: id, teamId: "T1", alter: 36, zusatzJahre: 1, chance: 0.2, ende: true })) },
        },
      } as unknown as GameState;
      const pot = (gs: GameState) => ids.map((id) => gs.playerPotential!.find((r) => r.playerId === id)!.hiddenPotentialScore!);
      const neu = pot(gebeWiedergeburten("save-a", gross).gameState);
      const wunder = neu.filter((x) => x >= KARRIERE_ZAHLEN.wunder.von);
      expect(wunder.length).toBeGreaterThan(N * 0.0015);
      expect(wunder.length).toBeLessThan(N * 0.01);
      for (const x of wunder) expect(x).toBeLessThanOrEqual(KARRIERE_ZAHLEN.wunder.bis);
      const normal = neu.filter((x) => x < KARRIERE_ZAHLEN.wunder.von);
      expect(Math.max(...normal)).toBeLessThanOrEqual(65 + 10 + 0.5);
      const alt = pot(gebeWiedergeburten("save-a", { ...gross, seasonState: { ...gross.seasonState, entwicklungsRegel: { seasonId: "season-2", regel: "neu7" } } } as unknown as GameState).gameState);
      expect(Math.max(...alt)).toBeLessThanOrEqual(KARRIERE_ZAHLEN.potenzialMax);
    });

    it("originalForm: Obergrenze gewinnt, fehlende Obergrenze faellt auf den aktuellen Wert zurueck, ohne Decke dieselbe Referenz", () => {
      const aktuell = Object.fromEntries(ATTR.map((a) => [a, 30])) as Record<(typeof ATTR)[number], number>;
      expect(originalForm(aktuell, null)).toBe(aktuell);
      const teil = originalForm(aktuell, { power: 85 });
      expect(teil.power).toBe(85);
      expect(teil.will).toBe(30);
    });

    it("deterministisch", () => {
      const a = gebeWiedergeburten("save-a", neu8Saison("neu8")).gameState.players.find((p) => p.id === "alt1")!.attributeSheetStats;
      const b = gebeWiedergeburten("save-a", neu8Saison("neu8")).gameState.players.find((p) => p.id === "alt1")!.attributeSheetStats;
      expect(a).toEqual(b);
    });
  });

  it("neueAttribute trifft den Ziel-Gesamtwert und haelt die Form", () => {
    const alt = Object.fromEntries(ATTR.map((a, i) => [a, 60 + i * 2])) as Record<(typeof ATTR)[number], number>;
    let s = 1;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const neu = neueAttribute(alt, 40, rnd);
    expect(Math.abs(gesamtwertAusAttributen(neu) - 40)).toBeLessThan(1);
    expect(neu.determination).toBeLessThan(neu.torment + 20);
    for (const a of ATTR) {
      expect(neu[a]).toBeGreaterThanOrEqual(1);
      expect(neu[a]).toBeLessThanOrEqual(99);
    }
  });
});
