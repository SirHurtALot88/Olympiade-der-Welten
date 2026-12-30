/** Regel KARTEN_STRAFEN (30.12.): Strafe nach Gehalt, Hausregel, Liga-Topf, nur neue Spiele. */
import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { setzeStrafenHausregel, strafeCent } from "@/lib/resolve/karten-strafe-buchung";
import { kartenStrafenFuer, stempleKartenStrafen, stempleKartenStrafenNeuesSpiel } from "@/lib/resolve/karten-strafen";
import { bucheKartenNachSpieltag, type Karte, type KartenArt } from "@/lib/resolve/schiri-karten";
import { schiriAktivFuer, stempleSchiriRegel } from "@/lib/resolve/schiri-regel";

/** Zwei Ligen zu je zwei Klubs; `gehalt` ist das Jahresgehalt des Spielers p1 bei Team a. */
function spiel(gehalt = 7.2, neu = true): GameState {
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: [], leagueByTeamId: { a: "liga1", b: "liga1", c: "liga2", d: "liga2" } },
    teams: ["a", "b", "c", "d"].map((teamId) => ({ teamId, name: teamId, cash: 100 })),
    players: [{ id: "p1", name: "Prof Schnappnadel" }],
    rosters: [{ playerId: "p1", teamId: "a", salary: gehalt }],
  } as unknown as GameState;
  process.env.OLY_SCHIRI = "neu";
  const mitSchiri = stempleSchiriRegel(roh);
  return neu ? stempleKartenStrafenNeuesSpiel(mitSchiri) : stempleKartenStrafen(mitSchiri);
}

function spieltag(gs: GameState, matchdayId: string, arten: KartenArt[], disciplineId = "tdm"): GameState {
  const karten: Karte[] = arten.map((art) => ({ art, spielerId: "p1", teamId: "a" }));
  return bucheKartenNachSpieltag(gs, { disciplinePreviews: [{ disciplineId, disciplineSide: "d1", karten }] }, matchdayId, ["d1"]);
}

const kasse = (gs: GameState) => gs.teams.map((t) => t.cash);
const summe = (gs: GameState) => Math.round(gs.teams.reduce((s, t) => s + t.cash, 0) * 100) / 100;
const strafen = (gs: GameState) => (gs.seasonState.kartenStrafenStand?.strafen ?? []).reduce((s, z) => s + z.c, 0) / 100;

afterEach(() => {
  delete process.env.OLY_KARTEN_STRAFEN;
  delete process.env.OLY_SCHIRI;
});

describe("karten-strafen", () => {
  it("rechnet die Beispiele aus dem Konzept", () => {
    expect(schiriAktivFuer(spiel(), "md-1")).toBe(true);
    // Prof Schnappnadel: 3 Zeitstrafen, dann Rot = 2,6 C
    expect(strafen(spieltag(spiel(7.2), "md-1", ["zeit", "zeit", "zeit", "rot"]))).toBeCloseTo(2.6, 1);
    // Vynara 2.0: 1 Gelb, 3 Zeitstrafen, dann Rot = 0,8 C
    expect(strafen(spieltag(spiel(1.74), "md-1", ["gelb", "zeit", "zeit", "zeit", "rot"]))).toBeCloseTo(0.8, 1);
    // Doc Orion: 2 Gelbe = 0,2 C
    expect(strafen(spieltag(spiel(6.7), "md-1", ["gelb", "gelb"]))).toBeCloseTo(0.2, 1);
    // Mindestgehalt 1 C
    expect(strafeCent("rot", 0.2, 0)).toBe(strafeCent("rot", 1, 0));
  });

  it("zaehlt frueherere Karten der Saison ueber Spieltage hinweg", () => {
    const nach = spieltag(spieltag(spiel(20), "md-1", ["gelb"]), "md-2", ["gelb"]);
    expect(nach.seasonState.kartenStrafenStand?.strafen?.map((z) => z.c)).toEqual([25, 38]);
  });

  it("Klub zahlt: Geld geht in den Topf seiner Liga und kommt zu gleichen Teilen zurueck", () => {
    const nach = spieltag(spiel(20), "md-1", ["rot"]);
    expect(kasse(nach)).toEqual([99, 101, 100, 100]);
    expect(summe(nach)).toBe(400);
  });

  it("Spieler zahlt: die Klubkasse wird nicht belastet, der Topf kommt aus dem einbehaltenen Gehalt", () => {
    const nach = spieltag(setzeStrafenHausregel(spiel(20), "a", "spieler"), "md-1", ["rot"]);
    expect(kasse(nach)).toEqual([101, 101, 100, 100]);
    const auszug = buildKontoauszuege(nach).get("a")!;
    expect(auszug.jeArt).toMatchObject({ strafe_karte: -2, strafe_einbehalt: 2, strafen_topf: 1 });
  });

  it("Kontoauszug und Kasse passen zusammen", () => {
    const nach = spieltag(spiel(13.37), "md-1", ["gelb", "zeit", "rot"]);
    for (const t of nach.teams) {
      const zeilen = buildKontoauszuege(nach).get(t.teamId)!.zeilen.filter((z) => z.art.startsWith("straf"));
      expect(t.cash - 100).toBeCloseTo(zeilen.reduce((s, z) => s + z.betrag, 0), 2);
    }
    expect(summe(nach)).toBe(400);
  });

  it("derselbe Spieltag zweimal gebucht kostet nur einmal", () => {
    const einmal = spieltag(spiel(20), "md-1", ["rot"]);
    expect(spieltag(einmal, "md-1", ["rot"])).toBe(einmal);
  });

  it("nur neue Spiele; ohne Stempel unveraendert", () => {
    const alt = spiel(20, false);
    expect(kartenStrafenFuer(alt, "md-1")).toBe("alt");
    const nach = spieltag(alt, "md-1", ["rot"]);
    expect(kasse(nach)).toEqual([100, 100, 100, 100]);
    expect(nach.seasonState.kartenStrafenStand).toBeUndefined();
    expect(nach.seasonState.kartenKonto?.spieler.p1?.karriere.rot).toBe(1);
  });

  it("Rueckweg: aus-sofort schaltet ein gestempeltes Spiel ab", () => {
    const neu = spiel(20);
    process.env.OLY_KARTEN_STRAFEN = "aus-sofort";
    expect(kasse(spieltag(neu, "md-1", ["rot"]))).toEqual([100, 100, 100, 100]);
  });
});
