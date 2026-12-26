import { beforeAll, describe, expect, it } from "vitest";

import { computeCompositeSellScore } from "@/lib/ai/ai-composite-sell-score";
import { buildTeamPlayerTrainingLoadPlans } from "@/lib/ai/ai-player-training-load-service";
import type { GameState, PlayerMoraleState } from "@/lib/data/olyDataTypes";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { kiAnsprachen } from "@/lib/morale/ansprache";
import { moralTrainingsErklaerung, moralTrainingsFaktor, wechselwunschAktiv } from "@/lib/morale/moral-verhalten";
import { assessPlayerMorale, getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { pflegeAufstellungsZug, pflegeFall, WECHSEL_PFLEGE } from "@/lib/morale/wechsel-pflege";
import { MENSCHEN_TEILE } from "@/lib/resolve/menschen-regel";
import { menschenMoralVerhalten, wunschSchwelle, WECHSELWUNSCH_NR } from "@/lib/season/menschen/moral-verhalten";
import { baueTrainingsZielKontext, berechneSpieltagsZuwachs, bestimmeTrainingsZiel, hatVollenAttributbogen } from "@/lib/training/spieltag-training";

/** MORAL, DIE VERHALTEN AENDERT (Spur Menschen M9b): Trainingsertrag, Hilfe fuer Junge, Wechselwunsch. */

const IDS = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const AB_1 = [{ ab: null, format: "neu" as const }];
let BASIS: GameState;
/** Zwei Kader, je 8 Spieler: die ersten drei jung (20), zwei in der Mitte (25), drei erfahren (31). */
let KADER: Record<string, string[]>;
let TEAM_A: string;
let TEAM_B: string;

beforeAll(() => {
  const voll = createSingleplayerGameState();
  [TEAM_A, TEAM_B] = [...new Set(voll.rosters.map((r) => r.teamId))].slice(0, 2) as [string, string];
  const rosters = [TEAM_A, TEAM_B].flatMap((t) => voll.rosters.filter((r) => r.teamId === t).slice(0, 8));
  KADER = Object.fromEntries([TEAM_A, TEAM_B].map((t) => [t, rosters.filter((r) => r.teamId === t).map((r) => r.playerId)]));
  const imKader = new Set(rosters.map((r) => r.playerId));
  const seasonId = voll.season.id;
  const alter = (id: string) => {
    const platz = [...KADER[TEAM_A]!, ...KADER[TEAM_B]!].indexOf(id) % 8;
    return platz < 3 ? 20 : platz < 5 ? 25 : 31;
  };
  BASIS = {
    ...voll,
    scenarioMeta: { ...(voll.scenarioMeta ?? {}), gameMode: "battle" },
    teams: voll.teams.filter((t) => t.teamId === TEAM_A || t.teamId === TEAM_B),
    rosters,
    players: voll.players.filter((p) => imKader.has(p.id)).map((p) => ({ ...p, trainingMode: "mittel" as const, fatigue: 0, traitsPositive: [], traitsNegative: [] })),
    playerLifecycle: [...imKader].map((playerId) => ({ playerId, alterBasis: alter(playerId), basisSaison: 1 })),
    season: { ...voll.season, matchdayIds: IDS, totalMatchdays: 20 },
    matchdayState: { ...voll.matchdayState, matchdayId: "md-4" },
    seasonState: {
      ...voll.seasonState,
      seasonId,
      entwicklungsRegel: { seasonId, regel: "neu" },
      alterRegel: { seasonId, wechsel: AB_1 },
      ereignisse: { seasonId, wechsel: AB_1 },
      menschenRegel: { seasonId, wechsel: AB_1, ursprung: "neu", teile: ["moral-verhalten"] },
      teamControlSettings: { [TEAM_A]: { teamId: TEAM_A, controlMode: "manual", ownerId: "user_local" }, [TEAM_B]: { teamId: TEAM_B, controlMode: "ai" } },
    },
  } as unknown as GameState;
}, 60_000);

/** Moralstand: je Team ein Wert, Ausnahmen je Spieler. */
function mitMoral(jeTeam: Record<string, number>, jeSpieler: Record<string, number> = {}, gs: GameState = BASIS): GameState {
  const playerMoraleState = gs.rosters.map((r) => ({
    playerId: r.playerId,
    teamId: r.teamId,
    morale: jeSpieler[r.playerId] ?? jeTeam[r.teamId] ?? 60,
    visibleMood: "neutral",
    reasons: [{ reasonId: "bank", label: "Zu wenig Einsätze", valueDelta: -9, source: "test" }],
    contractIntent: "willing_to_extend",
    lastUpdatedSeasonId: gs.season.id,
  })) as unknown as PlayerMoraleState[];
  return { ...gs, playerMoraleState };
}

const faktor = (gs: GameState, playerId: string) => moralTrainingsFaktor(gs, playerId);
const summe = (werte: number[]) => werte.reduce((a, b) => a + b, 0);

describe("Trainingsertrag und Hilfe fuer Junge", () => {
  it("neue Spiele bekommen den Teil; ohne Teil oder ohne Moralstand ist alles 1", () => {
    expect(MENSCHEN_TEILE).toContain("moral-verhalten");
    const ohneTeil = mitMoral({ [TEAM_A]: 90 }, {}, { ...BASIS, seasonState: { ...BASIS.seasonState, menschenRegel: { ...BASIS.seasonState.menschenRegel!, teile: ["form"] } } });
    expect(faktor(ohneTeil, KADER[TEAM_A]![0]!).gesamt).toBe(1);
    expect(faktor(BASIS, KADER[TEAM_A]![0]!).gesamt).toBe(1);
  });

  it("eigene Moral: zufrieden bringt mehr, unzufrieden weniger; der Schnitt je Altersgruppe bleibt 1", () => {
    const [a, b] = [KADER[TEAM_A]![3]!, KADER[TEAM_A]![4]!];
    const gs = mitMoral({ [TEAM_A]: 60, [TEAM_B]: 60 }, { [a]: 90, [b]: 30 });
    expect(faktor(gs, a).moral).toBeGreaterThan(1.04);
    expect(faktor(gs, b).moral).toBeLessThan(0.96);
    const mitte = [TEAM_A, TEAM_B].flatMap((t) => [KADER[t]![3]!, KADER[t]![4]!]);
    expect(summe(mitte.map((id) => faktor(gs, id).moral)) / mitte.length).toBeCloseTo(1, 10);
  });

  it("zufriedene Erfahrene helfen den Jungen, unzufriedene bremsen; die Liga gewinnt und verliert nichts", () => {
    const erfahrene = (t: string) => KADER[t]!.slice(5);
    const gs = mitMoral(
      {},
      Object.fromEntries([...erfahrene(TEAM_A).map((id) => [id, 85]), ...erfahrene(TEAM_B).map((id) => [id, 35])]),
    );
    const jung = (t: string) => KADER[t]!.slice(0, 3);
    for (const id of jung(TEAM_A)) expect(faktor(gs, id).hilfe).toBeGreaterThan(1.03);
    for (const id of jung(TEAM_B)) expect(faktor(gs, id).hilfe).toBeLessThan(0.97);
    expect(summe([...jung(TEAM_A), ...jung(TEAM_B)].map((id) => faktor(gs, id).hilfe - 1))).toBeCloseTo(0, 10);
    for (const id of [...erfahrene(TEAM_A), ...erfahrene(TEAM_B)]) expect(faktor(gs, id).hilfe).toBe(1);
  });

  it("steigt die Moral aller, bleibt der Liga-Schnitt gleich", () => {
    for (const niveau of [40, 60, 80]) {
      const gs = mitMoral({ [TEAM_A]: niveau + 5, [TEAM_B]: niveau - 5 });
      const alle = gs.rosters.map((r) => faktor(gs, r.playerId).gesamt);
      expect(summe(alle) / alle.length).toBeCloseTo(1, 2);
    }
  });

  it("der gebuchte Trainingszuwachs traegt genau diesen Faktor", () => {
    const gs = mitMoral({ [TEAM_A]: 90, [TEAM_B]: 30 });
    const spieler = gs.players.find((p) => KADER[TEAM_A]!.includes(p.id) && hatVollenAttributbogen(p))!;
    const ziel = bestimmeTrainingsZiel(baueTrainingsZielKontext(gs, "md-4"), spieler)!;
    const zuwachs = (stand: GameState) => berechneSpieltagsZuwachs({ gameState: stand, player: spieler, ziel: ziel.ziel, quelle: ziel.quelle, spieltagId: "md-4" })!.summe;
    const ohne = zuwachs(BASIS);
    expect(ohne).toBeGreaterThan(0);
    expect(zuwachs(gs) / ohne).toBeCloseTo(faktor(gs, spieler.id).gesamt, 2);
  });
});

describe("Zerlegung fuer die Trainingsseite", () => {
  it("dieselben Faktoren wie die Buchung, dazu eigene Moral und die Erfahrenen, die wirken", () => {
    const [a, b, c] = KADER[TEAM_A]!.slice(5) as [string, string, string];
    const gs = mitMoral({}, { [a]: 70, [b]: 95, [c]: 40 });
    const jung = KADER[TEAM_A]![0]!;
    const e = moralTrainingsErklaerung(gs, jung, TEAM_A, "md-4")!;
    expect(e.gesamt).toBe(faktor(gs, jung).gesamt);
    expect(e).toMatchObject({ jung: true, eigeneMoral: 60, erfahrene: [b, a] });
    expect(e.erfahrenenSumme).toBeGreaterThan(0);
    expect(moralTrainingsErklaerung(gs, KADER[TEAM_A]![3]!, TEAM_A, "md-4")!.jung).toBe(false);
    // Ohne Moralstand dieses Spielers in diesem Team oder ohne Regel gibt es keine Zeile.
    expect(moralTrainingsErklaerung(gs, jung, TEAM_B, "md-4")).toBeNull();
    expect(moralTrainingsErklaerung(BASIS, jung, TEAM_A, "md-4")).toBeNull();
  });
});

describe("Wechselwunsch", () => {
  const ichA = () => KADER[TEAM_A]![0]!;
  const ichB = () => KADER[TEAM_B]![0]!;
  const tag = (gs: GameState, n: number) => menschenMoralVerhalten(gs, { saveId: "s", matchdayId: `md-${n}`, gewertet: n, naechster: n + 1 });
  const tief = (gs: GameState = BASIS, wert = 25) => mitMoral({}, { [ichA()]: wert, [ichB()]: wert }, gs);
  const meldungen = (gs: GameState) => ereignisEintraege(gs).filter((e) => e.katalogNr === WECHSELWUNSCH_NR);

  it("erst nach drei Spieltagen in Folge; Nachricht nur an Menschen, KI erlebt dasselbe", () => {
    let gs = tag(tief(), 1);
    gs = tag(tief(gs), 2);
    expect(wechselwunschAktiv(gs, ichA(), TEAM_A)).toBe(false);
    expect(meldungen(gs)).toEqual([]);
    gs = tag(tief(gs), 3);
    expect(wechselwunschAktiv(gs, ichA(), TEAM_A)).toBe(true);
    expect(wechselwunschAktiv(gs, ichB(), TEAM_B)).toBe(true);
    expect(gs.playerMoraleState!.find((z) => z.playerId === ichA())!.contractIntent).toBe("considering_exit");
    expect(meldungen(gs).map((e) => [e.teamId, e.spielerId])).toEqual([[TEAM_A, ichA()]]);
    expect(meldungen(gs)[0]!.text.join(" ")).toContain("Zu wenig Einsätze");
  });

  it("ein guter Spieltag dazwischen setzt die Zaehlung zurueck", () => {
    let gs = tag(tief(), 1);
    gs = tag(tief(gs), 2);
    gs = tag(mitMoral({}, {}, gs), 3);
    gs = tag(tief(gs), 4);
    expect(wechselwunschAktiv(gs, ichA(), TEAM_A)).toBe(false);
  });

  it("bleibt bis zur klaren Erholung, dann Rueckzug mit Nachricht", () => {
    let gs = BASIS;
    for (const n of [1, 2, 3]) gs = tag(tief(gs), n);
    // Knapp ueber der Schwelle reicht nicht; die Bewertung sagt trotzdem "denkt an Wechsel".
    gs = tag(tief(gs, 45), 4);
    expect(wechselwunschAktiv(gs, ichA(), TEAM_A)).toBe(true);
    expect(["considering_exit", "refuses_extension"]).toContain(assessPlayerMorale({ gameState: gs, playerId: ichA(), teamId: TEAM_A })!.contractIntent);
    gs = tag(tief(gs, 70), 5);
    expect(wechselwunschAktiv(gs, ichA(), TEAM_A)).toBe(false);
    expect(gs.playerMoraleState!.find((z) => z.playerId === ichA())!.contractIntent).toBe("willing_to_extend");
    expect(meldungen(gs).map((e) => e.titel.split(" ").slice(-2).join(" "))).toEqual(["will weg", "bleibt doch"]);
  });

  it("wer den Klub verlaesst, nimmt den Wunsch nicht mit", () => {
    let gs = BASIS;
    for (const n of [1, 2, 3]) gs = tag(tief(gs), n);
    gs = tag({ ...gs, rosters: gs.rosters.filter((r) => r.playerId !== ichA()) }, 4);
    expect(gs.seasonState.wechselWuensche!.map((w) => w.playerId)).toEqual([ichB()]);
  });

  it("Wesen entscheidet, wann es kritisch wird", () => {
    const mit = (zug: string) => wunschSchwelle({ traitsPositive: [zug], traitsNegative: [] } as never);
    expect(mit("Loyal")).toBeLessThan(mit("Calm"));
    expect(mit("Ambitious")).toBeGreaterThan(mit("Calm"));
  });

  it("die KI gibt ihn eher ab", () => {
    let gs = BASIS;
    for (const n of [1, 2, 3]) gs = tag(tief(gs), n);
    const wert = (stand: GameState) =>
      computeCompositeSellScore({
        gameState: stand,
        saveId: "s",
        teamId: TEAM_B,
        player: stand.players.find((p) => p.id === ichB())!,
        roster: stand.rosters.find((r) => r.playerId === ichB())!,
      } as never);
    expect(wert(gs).components.wechselwunsch).toBeGreaterThan(0);
    expect(wert(BASIS).components.wechselwunsch).toBe(0);
  });
});

describe("Wechsel-Pflege (Teil wechsel-pflege)", () => {
  const mitPflege = (gs: GameState): GameState => ({
    ...gs,
    seasonState: { ...gs.seasonState, menschenRegel: { ...gs.seasonState.menschenRegel!, teile: ["moral-verhalten", "gespraech", "wechsel-pflege"] } },
  });
  const tag = (gs: GameState, n: number) => menschenMoralVerhalten(gs, { saveId: "s", matchdayId: `md-${n}`, gewertet: n, naechster: n + 1 });
  /** Spieler eines Teams, staerkster zuerst. */
  const nachStaerke = (team: string) =>
    [...KADER[team]!].sort((a, b) => {
      const wert = (id: string) => getPlayerRosterStrength(BASIS.players.find((p) => p.id === id)!, BASIS.rosters.find((r) => r.playerId === id));
      return wert(b) - wert(a) || a.localeCompare(b);
    });
  const stark = (team: string) => nachStaerke(team)[0]!;
  const schwach = (team: string) => nachStaerke(team).at(-1)!;
  const mitWunsch = (ids: () => string[]) => {
    let gs = mitPflege(BASIS);
    for (const n of [1, 2, 3]) gs = tag(mitMoral({}, Object.fromEntries(ids().map((id) => [id, 25])), gs), n);
    return gs;
  };

  it("der Wunsch faellt schon ab Schwelle + 4 weg, ohne den Teil erst ab + 8, und kommt nicht sofort wieder", () => {
    const id = () => KADER[TEAM_A]![0]!;
    const knapp = (basis: GameState) => {
      let gs = basis;
      for (const n of [1, 2, 3]) gs = tag(mitMoral({}, { [id()]: 25 }, gs), n);
      return tag(mitMoral({}, { [id()]: 45 }, gs), 4);
    };
    expect(wechselwunschAktiv(knapp(BASIS), id(), TEAM_A)).toBe(true);
    let gs = knapp(mitPflege(BASIS));
    expect(wechselwunschAktiv(gs, id(), TEAM_A)).toBe(false);
    // Abwechselnd knapp drunter und knapp drueber: kein Hin und Her.
    for (const n of [5, 6, 7, 8, 9, 10]) {
      gs = tag(mitMoral({}, { [id()]: n % 2 ? 38 : 45 }, gs), n);
      expect(wechselwunschAktiv(gs, id(), TEAM_A)).toBe(false);
    }
  });

  it("nur KI-Klubs kuemmern sich: den Starken halten, den Schwaechsten ziehen lassen; Menschen nie", () => {
    const gs = mitWunsch(() => [stark(TEAM_B), schwach(TEAM_B), stark(TEAM_A)]);
    expect(pflegeFall(gs, TEAM_B, stark(TEAM_B))).toBe("halten");
    expect(pflegeFall(gs, TEAM_B, schwach(TEAM_B))).toBe("ziehen-lassen");
    expect(pflegeFall(gs, TEAM_A, stark(TEAM_A))).toBeNull();
    expect(pflegeAufstellungsZug(gs, TEAM_B, stark(TEAM_B), "md-4")).toBe(WECHSEL_PFLEGE.einsatzZug);
    expect(pflegeAufstellungsZug(gs, TEAM_B, schwach(TEAM_B), "md-4")).toBe(0);
    expect(pflegeAufstellungsZug(gs, TEAM_A, stark(TEAM_A), "md-4")).toBe(0);
    const verkauf = (id: string) =>
      computeCompositeSellScore({
        gameState: gs,
        saveId: "s",
        teamId: TEAM_B,
        player: gs.players.find((p) => p.id === id)!,
        roster: gs.rosters.find((r) => r.playerId === id)!,
      } as never).components.wechselwunsch;
    expect(verkauf(schwach(TEAM_B))).toBe(WECHSEL_PFLEGE.verkaufGewicht);
    expect(verkauf(stark(TEAM_B))).toBeLessThan(WECHSEL_PFLEGE.verkaufGewicht);
  });

  it("die Ansprache geht zuerst an den Unzufriedenen, den der Klub halten will", () => {
    const stand = mitPflege(mitMoral({ [TEAM_B]: 75 }, { [stark(TEAM_B)]: 30 }));
    const nachher = kiAnsprachen(stand, { matchdayId: "md-4", auchDelegierte: false, legtAngebotVor: () => false });
    expect(nachher.seasonState.ansprachen!.find((e) => e.teamId === TEAM_B)!.playerId).toBe(stark(TEAM_B));
  });

  it("ein Unzufriedener trainiert im KI-Klub nicht hart", () => {
    const stand = mitMoral({ [TEAM_B]: 75 }, { [stark(TEAM_B)]: 30 });
    const modus = (gs: GameState) =>
      buildTeamPlayerTrainingLoadPlans({ gameState: gs, teamId: TEAM_B, teamBaselineIntensity: "hard" }).find((p) => p.playerId === stark(TEAM_B))!.selectedMode;
    expect(modus(stand)).toBe("hart");
    expect(modus(mitPflege(stand))).not.toBe("hart");
  });
});
