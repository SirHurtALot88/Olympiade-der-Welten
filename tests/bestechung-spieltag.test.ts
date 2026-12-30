import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BESTECHUNG_WIRKUNG, bestechungsFaelleFuer, bestechungUmschlag, bucheBestechungNachSpieltag } from "@/lib/resolve/bestechung-spieltag";
import { sperreFuer } from "@/lib/resolve/schiri-karten";
import type { GameState } from "@/lib/data/olyDataTypes";

const SPIELTAGE = Array.from({ length: 400 }, (_, i) => `md-${i}`);

function spielstand(regel = true): GameState {
  const spieler = (id: string) => ({ id, name: `N-${id}`, traitsPositive: [], traitsNegative: ["Cheater"] });
  return {
    season: { id: "season-1", matchdayIds: SPIELTAGE },
    matchdayState: { matchdayId: "md-0" },
    teams: [{ teamId: "A", cash: 50 }, { teamId: "B", cash: 50 }],
    players: [spieler("a1"), spieler("b1")],
    rosters: [{ id: "r-a1", teamId: "A", playerId: "a1", salary: 5 }, { id: "r-b1", teamId: "B", playerId: "b1", salary: 5 }],
    seasonState: {
      seasonId: "season-1",
      ...(regel ? { bestechung: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] } } : {}),
      dirtySport: { seasonId: "season-1", ursprung: "neu", wechsel: [{ ab: null, format: "neu" }] },
      lineupDrafts: SPIELTAGE.flatMap((md) => ["A", "B"].map((teamId) => ({
        saveId: "s", seasonId: "season-1", matchdayId: md, teamId,
        entries: [{ disciplineId: "hockey", playerId: `${teamId.toLowerCase()}1`, activePlayerId: `r-${teamId.toLowerCase()}1` }],
      }))),
    },
  } as unknown as GameState;
}

/** Erster Spieltag, an dem Team A den gesuchten Fall hat. */
function suche(gs: GameState, passt: (f: ReturnType<typeof bestechungsFaelleFuer>[number]) => boolean) {
  for (const md of SPIELTAGE.slice(0, -2)) {
    const fall = bestechungsFaelleFuer(gs, md).find((f) => f.teamId === "A" && passt(f));
    if (fall) return { md, fall };
  }
  throw new Error("kein passender Fall");
}

const vorschau = (beutel: string[] = []) => ({ disciplinePreviews: [{ disciplineId: "hockey", karten: beutel.map((spielerId) => ({ spielerId, beutel: true })) }] });
const kasse = (gs: GameState) => gs.teams.reduce((s, t) => s + (t.cash ?? 0), 0);

describe("bestechung am Spieltag", () => {
  const vorgabe = BESTECHUNG_WIRKUNG.an;
  beforeAll(() => { BESTECHUNG_WIRKUNG.an = true; });
  afterAll(() => { BESTECHUNG_WIRKUNG.an = vorgabe; });

  it("bis zum Kabinenbrief ist die Wirkung aus, auch mit Regel", () => {
    expect(vorgabe).toBe(false);
    BESTECHUNG_WIRKUNG.an = false;
    const gs = spielstand();
    expect(SPIELTAGE.flatMap((md) => bestechungsFaelleFuer(gs, md))).toEqual([]);
    expect(bucheBestechungNachSpieltag(gs, gs, vorschau(["a1"]), "md-0")).toBe(gs);
    BESTECHUNG_WIRKUNG.an = true;
  });

  it("ohne Regel kein Fall, kein Umschlag, gleiche Referenz", () => {
    const gs = spielstand(false);
    expect(SPIELTAGE.flatMap((md) => bestechungsFaelleFuer(gs, md))).toEqual([]);
    expect(bestechungUmschlag(gs, "hockey", "md-0")).toEqual({});
    expect(bucheBestechungNachSpieltag(gs, gs, vorschau(), "md-0")).toBe(gs);
  });

  it("Umschlag traegt Name und Disziplin; verpufftes Geld vor dem Anpfiff reist nicht mit", () => {
    const gs = spielstand();
    const { md, fall } = suche(gs, (f) => f.ausgang === "wirkt");
    expect(bestechungUmschlag(gs, "hockey", md).bestechung?.faelle).toContainEqual({ d: "hockey", n: "N-a1", a: "wirkt", w: fall.zeitpunkt });
    const weg = suche(gs, (f) => f.ausgang === "geld-weg" && f.zeitpunkt === "vorher");
    expect(bestechungUmschlag(gs, "hockey", weg.md).bestechung?.faelle.some((f) => f.n === "N-a1") ?? false).toBe(false);
  });

  it("aufgeflogen: Sperre am Folgespieltag, doppelter Preis in den Liga-Topf, nur einmal", () => {
    const gs = spielstand();
    const { md, fall } = suche(gs, (f) => f.ausgang === "auffliegt" && f.zeitpunkt === "vorher");
    const nach = bucheBestechungNachSpieltag(gs, gs, vorschau(), md);
    const naechster = SPIELTAGE[SPIELTAGE.indexOf(md) + 1]!;
    expect(sperreFuer(nach, "a1", naechster)?.grund).toBe("bestechung");
    // Die Strafe geht in den Topf und wird an die Liga zurueckverteilt: die Summe bleibt, A zahlt netto.
    expect(kasse(nach)).toBeCloseTo(kasse(gs), 2);
    expect(nach.seasonState.kartenStrafenStand?.topf?.reduce((s, z) => s + z.c, 0)).toBeGreaterThanOrEqual(fall.preisCent * 2);
    expect(bucheBestechungNachSpieltag(nach, gs, vorschau(), md)).toBe(nach);
  });

  it("spaeter aufgeflogen: erst einen Spieltag danach gesperrt", () => {
    const gs = spielstand();
    const { md } = suche(gs, (f) => f.spaeterAufgeflogen && f.zeitpunkt === "vorher");
    const i = SPIELTAGE.indexOf(md);
    const erst = bucheBestechungNachSpieltag(gs, gs, vorschau(), md);
    expect(sperreFuer(erst, "a1", SPIELTAGE[i + 1]!)).toBeNull();
    const dann = bucheBestechungNachSpieltag(erst, erst, vorschau(), SPIELTAGE[i + 1]!);
    expect(sperreFuer(dann, "a1", SPIELTAGE[i + 2]!)?.grund).toBe("bestechung");
    expect(dann.seasonState.bestechungsBuch?.faelle.some((f) => f.offen && f.matchdayId === md)).toBe(false);
  });

  it("im Spiel: ohne Anlass verfaellt der Fall, mit Anlass zaehlt er", () => {
    const gs = spielstand();
    const { md } = suche(gs, (f) => f.zeitpunkt === "im-spiel");
    const von = (s: GameState) => (s.seasonState.bestechungsBuch?.faelle ?? []).filter((f) => f.teamId === "A" && f.matchdayId === md);
    expect(von(bucheBestechungNachSpieltag(gs, gs, vorschau(), md))).toEqual([]);
    expect(von(bucheBestechungNachSpieltag(gs, gs, vorschau(["a1"]), md))).toHaveLength(1);
  });
});
