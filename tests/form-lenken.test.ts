import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState, PlayerFormState } from "@/lib/data/olyDataTypes";
import { zerlegeFormAenderung } from "@/lib/lineups/nach-dem-spieltag";
import { baueFormMeldungen } from "@/lib/lineups/form-moral-anzeige";
import { formLenkungFuerSpieltag, formwochePunkte } from "@/lib/morale/form-lenken";
import { advancePlayerFormState } from "@/lib/morale/form-moral-modifikator";
import { formwocheFaktor, kiFormwochenSetzen, setzeFormwoche } from "@/lib/morale/formwoche";
import { leiteTrainingsVorliebenAb } from "@/lib/training/trainings-vorlieben";

const SAISON = "season-1";
const ENV = ["OLY_MENSCHEN", "OLY_MENSCHEN_AUS", "OLY_TRAINING_VORLIEBEN", "OLY_FORM_REGEL"] as const;
const gemerkt: Record<string, string | undefined> = {};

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

type Spieler = { id: string; team: string; form: number; fatigue?: number; verletzt?: boolean };

function stand(spieler: Spieler[], optionen: { teile?: string[] | null; spielt?: Record<string, string>; matchdayId?: string } = {}): GameState {
  const matchdayId = optionen.matchdayId ?? "md-1";
  const teile = optionen.teile === undefined ? ["form"] : optionen.teile;
  const spielt = optionen.spielt ?? {};
  const teams = [...new Set(spieler.map((s) => s.team))];
  return {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: SAISON, matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`) },
    teams: teams.map((teamId) => ({ teamId })),
    players: spieler.map((s) => ({ id: s.id, className: "Krieger", fatigue: s.fatigue ?? 0 })),
    rosters: spieler.map((s) => ({ playerId: s.id, teamId: s.team })),
    matchdayState: { matchdayId, status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    playerFormState: spieler.map((s) => ({ playerId: s.id, teamId: s.team, form: s.form, lastSeasonId: SAISON, lastMatchdayId: null, appearances: 0, verlauf: [] })),
    seasonState: {
      seasonId: SAISON,
      teamControlSettings: {
        mensch: { controlMode: "manual", ownerId: "user_local" },
        delegiert: { controlMode: "manual", ownerId: "ramona_local" },
        ki: { controlMode: "ai" },
      },
      trainingsVorlieben: { seasonId: SAISON, regel: "v1" },
      formRegel: { seasonId: SAISON, regel: "v2" },
      ...(teile ? { menschenRegel: { seasonId: SAISON, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } } : {}),
      playerAvailabilityState: spieler
        .filter((s) => s.verletzt)
        .map((s) => ({ playerId: s.id, teamId: s.team, fatigue: 0, injuryStatus: "injured", injuryUntilMatchday: "md-5", injuredAtSeasonId: SAISON, injuredAtMatchdayId: "md-1" })),
      matchdayResults: [],
      playerDisciplinePerformances: Object.entries(spielt).map(([playerId, disciplineId]) => ({
        matchdayResultId: `erg-${matchdayId}`,
        playerId,
        disciplineId,
        baseValue: 50,
        finalPlayerScore: 50,
      })),
    },
  } as unknown as GameState;
}

/** Spieltag gewertet: die Ergebnis-Zeile dazu, dann die Form fortschreiben (wie `matchday-progress-service`). */
function werte(gs: GameState, matchdayId: string): PlayerFormState[] {
  const gewertet = {
    ...gs,
    seasonState: { ...gs.seasonState, matchdayResults: [{ id: `erg-${matchdayId}`, seasonId: SAISON, matchdayId }] },
  } as GameState;
  return advancePlayerFormState(gewertet, matchdayId, undefined, null, formLenkungFuerSpieltag(gewertet, matchdayId));
}

const lieblingVon = (id: string) => leiteTrainingsVorliebenAb({ id, className: "Krieger" } as never, SAISON).lieblinge[0];
const fremdVon = (id: string) => {
  const v = leiteTrainingsVorliebenAb({ id, className: "Krieger" } as never, SAISON);
  return ["100-meter", "basketball", "schach", "tennis"].find((d) => !v.lieblinge.includes(d))!;
};
const zeile = (zeilen: PlayerFormState[], id: string) => zeilen.find((z) => z.playerId === id)!;

describe("Form lenken (M9a, Teil form)", () => {
  it("ohne den Teil bleibt alles wie bisher", () => {
    const gs = stand([{ id: "a", team: "mensch", form: 30 }], { teile: null });
    expect(formLenkungFuerSpieltag(gs, "md-1")).toBeNull();
    expect(zeile(werte(gs, "md-1"), "a").verlauf!.at(-1)!.s).toBeUndefined();
    expect(kiFormwochenSetzen(gs)).toBe(gs);
    expect(setzeFormwoche(gs, { teamId: "mensch", playerIds: ["a"] })).toEqual({ ok: false, fehler: "regel_aus" });
  });

  it("Lieblingsdisziplin und Frische heben die Form leicht, ein müder Einsatz in fremder Disziplin nicht", () => {
    const gs = stand(
      [
        { id: "a", team: "mensch", form: 50 },
        { id: "b", team: "mensch", form: 50, fatigue: 40 },
      ],
      { spielt: { a: lieblingVon("a"), b: fremdVon("b") } },
    );
    const nach = werte(gs, "md-1");
    expect(zeile(nach, "a").verlauf!.at(-1)!.s).toEqual({ l: 2.4, f: 1.8 });
    expect(zeile(nach, "a").form).toBe(54.2);
    expect(zeile(nach, "b").verlauf!.at(-1)!.s).toBeUndefined();
    expect(zeile(nach, "b").form).toBe(50);
  });

  it("eine Pause beendet ein Tief schneller, ein Hoch nicht; Verletzte bekommen keine Pause", () => {
    const gs = stand([
      { id: "tief", team: "mensch", form: 20 },
      { id: "hoch", team: "mensch", form: 80 },
      { id: "weh", team: "mensch", form: 20, verletzt: true },
    ]);
    const nach = werte(gs, "md-1");
    expect(zeile(nach, "tief").form).toBe(30.5); // 20 + 0,35 * 30 statt 0,15 * 30
    expect(zeile(nach, "hoch").form).toBe(75.5);
    expect(zeile(nach, "weh").verlauf!.at(-1)!.s).toBeUndefined();
  });

  it("Formwoche: höchstens zwei, nur eigener gesunder Kader, nur vor der Wertung", () => {
    const gs = stand([
      { id: "a", team: "mensch", form: 30 },
      { id: "b", team: "mensch", form: 30 },
      { id: "c", team: "mensch", form: 30 },
      { id: "weh", team: "mensch", form: 30, verletzt: true },
      { id: "fremd", team: "ki", form: 30 },
    ], { matchdayId: "md-2" });
    expect(setzeFormwoche(gs, { teamId: "mensch", playerIds: ["a", "b", "c"] })).toMatchObject({ ok: false, fehler: "zu_viele" });
    expect(setzeFormwoche(gs, { teamId: "mensch", playerIds: ["fremd"] })).toMatchObject({ ok: false, fehler: "nicht_im_kader" });
    expect(setzeFormwoche(gs, { teamId: "mensch", playerIds: ["weh"] })).toMatchObject({ ok: false, fehler: "verletzt" });
    const gesetzt = setzeFormwoche(gs, { teamId: "mensch", playerIds: ["a", "b"] });
    if (!gesetzt.ok) throw new Error(gesetzt.fehler);
    const geaendert = setzeFormwoche(gesetzt.gameState, { teamId: "mensch", playerIds: ["c"] });
    if (!geaendert.ok) throw new Error(geaendert.fehler);
    expect(geaendert.gameState.seasonState.formwochen).toEqual([{ seasonId: SAISON, matchdayId: "md-2", teamId: "mensch", playerId: "c" }]);
    expect(zeile(werte(geaendert.gameState, "md-2"), "c").verlauf!.at(-1)!.s).toEqual({ p: 4, w: 12 });
    const gewertet = { ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ id: "erg", seasonId: SAISON, matchdayId: "md-2" }] } } as GameState;
    expect(setzeFormwoche(gewertet, { teamId: "mensch", playerIds: ["a"] })).toMatchObject({ ok: false, fehler: "kein_offener_spieltag" });
  });

  it("Formwoche wirkt weich: oben weniger, bei 100 nichts", () => {
    expect(formwochePunkte(30)).toBe(12);
    expect(formwochePunkte(75)).toBe(6);
    expect(formwochePunkte(100)).toBe(0);
  });

  it("Gewöhnung: halb, dann ein Viertel; nach drei Spieltagen ohne wieder voll; die KI zahlt nicht für halbe Wirkung", () => {
    const mit = (tage: number[], matchdayId: string, form = 20) => {
      const gs = stand([{ id: "a", team: "ki", form }], { matchdayId });
      gs.seasonState.formwochen = tage.map((t) => ({ seasonId: SAISON, matchdayId: `md-${t}`, teamId: "ki", playerId: "a" }));
      return gs;
    };
    expect(formwocheFaktor(mit([], "md-5"), "a", "md-5")).toBe(1);
    expect(formwocheFaktor(mit([4], "md-5"), "a", "md-5")).toBe(0.5);
    expect(formwocheFaktor(mit([3, 4], "md-5"), "a", "md-5")).toBe(0.25);
    expect(formwocheFaktor(mit([2], "md-5"), "a", "md-5")).toBe(0.5); // zwei Spieltage ohne
    expect(formwocheFaktor(mit([1], "md-5"), "a", "md-5")).toBe(1); // drei Spieltage ohne
    expect(zeile(werte(mit([4, 5], "md-5"), "md-5"), "a").verlauf!.at(-1)!.s).toMatchObject({ w: 6 });
    expect(kiFormwochenSetzen(mit([4], "md-5")).seasonState.formwochen).toHaveLength(1);
    expect(kiFormwochenSetzen(mit([1], "md-5")).seasonState.formwochen).toHaveLength(2);
  });

  it("KI und delegiertes Training wählen die zwei tiefsten, der selbst planende Mensch bleibt unberührt", () => {
    const kader = (team: string) => [
      { id: `${team}-1`, team, form: 29 },
      { id: `${team}-2`, team, form: 10 },
      { id: `${team}-3`, team, form: 20 },
      { id: `${team}-4`, team, form: 45 },
    ];
    const gs = stand([...kader("ki"), ...kader("delegiert"), ...kader("mensch")]);
    const nach = kiFormwochenSetzen(gs);
    const wahl = (team: string) => (nach.seasonState.formwochen ?? []).filter((e) => e.teamId === team).map((e) => e.playerId);
    expect(wahl("ki")).toEqual(["ki-2", "ki-3"]);
    expect(wahl("delegiert")).toEqual(["delegiert-2", "delegiert-3"]);
    expect(wahl("mensch")).toEqual([]);
    expect(kiFormwochenSetzen(nach)).toBe(nach);
  });

  it("gezeigt = gebucht: die Zerlegung nennt jeden Hebel und summiert sich zur Änderung", () => {
    const gs = stand([{ id: "a", team: "mensch", form: 50 }], { spielt: { a: lieblingVon("a") } });
    const gesetzt = setzeFormwoche(gs, { teamId: "mensch", playerIds: ["a"] });
    if (!gesetzt.ok) throw new Error(gesetzt.fehler);
    const nach = { ...gesetzt.gameState, playerFormState: werte(gesetzt.gameState, "md-1") } as GameState;
    const [meldung] = baueFormMeldungen(nach, "mensch", "md-1");
    const anteile = zerlegeFormAenderung(meldung!);
    expect(anteile.map((a) => a.id)).toEqual(expect.arrayContaining(["lieblingsdisziplin", "frisch", "formwoche"]));
    expect(anteile.reduce((s, a) => s + a.wert, 0)).toBe(Math.round(meldung!.nachher - meldung!.vorher));
    expect(meldung!.grund).toContain("Formwoche +");
  });

  it("Rechnung über zehn Spieltage (Ausgabe für die PR)", () => {
    // Ein Spieler, Leistung immer genau auf Erwartung: so sieht man nur, was die Hebel bewegen.
    const faelle: Array<{ name: string; start: number; spielt?: "fremd" | "liebling"; fatigue?: number; formwoche?: number[] }> = [
      { name: "Tief 25, spielt weiter (müde, fremde Disziplin)", start: 25, spielt: "fremd", fatigue: 40 },
      { name: "Tief 25, spielt Lieblingsdisziplin frisch", start: 25, spielt: "liebling" },
      { name: "Tief 25, Pause", start: 25 },
      { name: "Tief 25, Pause, Formwoche am 1. Spieltag", start: 25, formwoche: [1] },
      { name: "Mitte 50, spielt weiter (müde, fremde Disziplin)", start: 50, spielt: "fremd", fatigue: 40 },
      { name: "Mitte 50, Lieblingsdisziplin frisch", start: 50, spielt: "liebling" },
      { name: "Mitte 50, Liebling frisch und jede Woche Formwoche", start: 50, spielt: "liebling", formwoche: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    ];
    const enden: number[] = [];
    for (const fall of faelle) {
      let form = fall.start;
      const verlauf = [form];
      let formwochen: NonNullable<GameState["seasonState"]["formwochen"]> = [];
      for (let tag = 1; tag <= 10; tag++) {
        const matchdayId = `md-${tag}`;
        const spielt: Record<string, string> = fall.spielt ? { a: fall.spielt === "liebling" ? lieblingVon("a") : fremdVon("a") } : {};
        let gs = stand([{ id: "a", team: "mensch", form, fatigue: fall.fatigue }], { spielt, matchdayId });
        gs.seasonState.formwochen = formwochen;
        if (fall.formwoche?.includes(tag)) {
          const gesetzt = setzeFormwoche(gs, { teamId: "mensch", playerIds: ["a"] });
          if (!gesetzt.ok) throw new Error(gesetzt.fehler);
          gs = gesetzt.gameState;
          formwochen = gs.seasonState.formwochen ?? [];
        }
        form = werte(gs, matchdayId)[0]!.form;
        verlauf.push(form);
      }
      enden.push(form);
      console.log(`${fall.name.padEnd(52)} ${verlauf.map((v) => Math.round(v)).join(" ")}`);
    }
    const [tiefMuede, tiefLiebling, tiefPause, , mitte, mitteLiebling, mitteAlles] = enden as [number, number, number, number, number, number, number];
    expect(tiefLiebling).toBeGreaterThan(tiefMuede);
    expect(tiefPause).toBeGreaterThan(tiefMuede);
    expect(mitteLiebling).toBeGreaterThan(mitte);
    expect(mitteAlles).toBeLessThan(100);
  });
});
