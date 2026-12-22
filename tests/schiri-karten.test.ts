import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ermittleVerletzungsgesperrteAmSpieltag, getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { bucheKartenListe, bucheKartenNachSpieltag, kartenAusProtokoll, kartenSichtVon, leeresKartenKonto, leseKarten, sperreFuer, type Karte } from "@/lib/resolve/schiri-karten";
import { stempleSchiriRegel } from "@/lib/resolve/schiri-regel";

/** KARTEN UND SPERREN (16.12.): Rot = 1 Spieltag, 5 Gelbe = 1 Spieltag, gebucht nur mit Stempel, idempotent, gesperrt = nicht einsetzbar (aber nicht verletzt). */
const ENV = ["OLY_SCHIRI", "NEXT_PUBLIC_OLY_SCHIRI"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(saison = "season-1", ids = ["md-1", "md-2", "md-3"]) {
  return stempleSchiriRegel({
    scenarioMeta: { gameMode: "battle" },
    season: { id: saison, matchdayIds: ids },
    seasonState: { seasonId: saison, matchdayResults: [] },
    matchdayState: { matchdayId: ids[0] },
    players: [{ id: "A", name: "Anna", fatigue: 0 }, { id: "B", name: "Bert", fatigue: 0 }],
    rosters: [{ teamId: "T1", playerId: "A" }, { teamId: "T2", playerId: "B" }],
    teams: [],
  } as never) as any;
}
const karte = (art: Karte["art"], spielerId = "A"): Karte => ({ art, spielerId, teamId: "T1", gegnerId: "B", vorfall: "raus" });
const vorschau = (karten: Karte[], disciplineId = "time-trial", disciplineSide: "d1" | "d2" = "d1") => ({ disciplinePreviews: [{ disciplineId, disciplineSide, karten }] });

describe("Karten buchen", () => {
  beforeEach(() => {
    for (const n of ENV) { gemerkt[n] = process.env[n]; delete process.env[n]; }
    process.env.OLY_SCHIRI = "an";
  });
  afterEach(() => {
    for (const n of ENV) { if (gemerkt[n] === undefined) delete process.env[n]; else process.env[n] = gemerkt[n]; }
  });

  it("Rot = ein Spieltag Sperre am FOLGENDEN Spieltag; Karriere und Saison zaehlen", () => {
    const neu = bucheKartenNachSpieltag(spielstand(), vorschau([karte("rot")]), "md-1", ["d1"]);
    expect(neu.seasonState.kartenKonto.spieler.A.karriere).toEqual({ gelb: 0, zeit: 0, rot: 1 });
    expect(neu.seasonState.kartenKonto.spieler.A.saisons["season-1"]).toEqual({ gelb: 0, zeit: 0, rot: 1 });
    expect(sperreFuer(neu, "A", "md-2")).toMatchObject({ grund: "rot", sperreMatchdayId: "md-2" });
    expect(sperreFuer(neu, "A", "md-1")).toBeNull();
    expect(sperreFuer(neu, "A", "md-3")).toBeNull();
    expect(sperreFuer(neu, "B", "md-2")).toBeNull();
  });

  it("fuenf Gelbe (Zeitstrafe zaehlt mit) = ein Spieltag Sperre; danach zaehlt es von vorn", () => {
    let gs = spielstand();
    for (const md of ["md-1"] as const) gs = bucheKartenNachSpieltag(gs, vorschau([karte("gelb"), karte("gelb"), karte("zeit"), karte("gelb")]), md, ["d1"]);
    expect(sperreFuer(gs, "A", "md-2")).toBeNull();
    expect(gs.seasonState.kartenKonto.spieler.A.gelbOffen).toBe(4);
    gs = bucheKartenNachSpieltag(gs, vorschau([karte("gelb"), karte("gelb")]), "md-2", ["d1"]);
    expect(sperreFuer(gs, "A", "md-3")).toMatchObject({ grund: "gelb5" });
    expect(gs.seasonState.kartenKonto.spieler.A.gelbOffen).toBe(1);
    expect(gs.seasonState.kartenKonto.spieler.A.karriere).toEqual({ gelb: 5, zeit: 1, rot: 0 });
    expect(gs.seasonState.kartenKonto.spieler.A.sperren).toBe(1);
  });

  it("Rot und fuenfte Gelbe am selben Tag sind EIN Spieltag Sperre", () => {
    const { konto, neueSperren } = bucheKartenListe(leeresKartenKonto(), [karte("gelb"), karte("gelb"), karte("gelb"), karte("gelb"), karte("gelb"), karte("rot")], {
      seasonId: "season-1", matchdayId: "md-1", disziplinId: "tdm", naechsterSpieltagId: "md-2",
    });
    expect(neueSperren).toHaveLength(1);
    expect(neueSperren[0].grund).toBe("rot");
    expect(konto.spieler.A.sperren).toBe(1);
  });

  it("idempotent je Spieltag und Disziplin; eine zweite Disziplin bucht extra", () => {
    const gs = spielstand();
    const einmal = bucheKartenNachSpieltag(gs, vorschau([karte("gelb")]), "md-1", ["d1"]);
    const zweimal = bucheKartenNachSpieltag(einmal, vorschau([karte("gelb")]), "md-1", ["d1"]);
    expect(zweimal).toBe(einmal);
    const tdm = bucheKartenNachSpieltag(einmal, vorschau([karte("gelb")], "tdm", "d2"), "md-1", ["d1", "d2"]);
    expect(tdm.seasonState.kartenKonto.spieler.A.karriere.gelb).toBe(2);
  });

  it("nur die neu geschriebenen Seiten zaehlen", () => {
    const gs = spielstand();
    expect(bucheKartenNachSpieltag(gs, vorschau([karte("rot")], "time-trial", "d2"), "md-1", ["d1"])).toBe(gs);
  });

  it("ohne Stempel (Schiri aus) wird nichts gebucht, ohne Karten dieselbe Referenz", () => {
    delete process.env.OLY_SCHIRI;
    const aus = spielstand();
    expect(bucheKartenNachSpieltag(aus, vorschau([karte("rot")]), "md-1", ["d1"])).toBe(aus);
    process.env.OLY_SCHIRI = "an";
    const an = spielstand();
    expect(bucheKartenNachSpieltag(an, vorschau([]), "md-1", ["d1"])).toBe(an);
  });

  it("Rot am letzten Spieltag: die Sperre gilt am ersten Spieltag der naechsten Saison", () => {
    const neu = bucheKartenNachSpieltag(spielstand(), vorschau([karte("rot")]), "md-3", ["d1"]);
    expect(neu.seasonState.kartenKonto.sperren[0]).toMatchObject({ sperreSaisonId: null, sperreMatchdayId: null });
    expect(sperreFuer(neu, "A", "md-1")).toBeNull();   // noch dieselbe Saison
    const naechste = { ...neu, season: { id: "season-2", matchdayIds: ["m2-1", "m2-2"] }, seasonState: { ...neu.seasonState, seasonId: "season-2" } };
    expect(sperreFuer(naechste, "A", "m2-1")).not.toBeNull();
    expect(sperreFuer(naechste, "A", "m2-2")).toBeNull();
  });

  it("offene Gelbe verfallen mit dem Saisonwechsel", () => {
    let gs = bucheKartenNachSpieltag(spielstand(), vorschau([karte("gelb"), karte("gelb"), karte("gelb"), karte("gelb")]), "md-1", ["d1"]);
    gs = { ...gs, season: { id: "season-2", matchdayIds: ["m2-1", "m2-2"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", schiriRegel: undefined } };
    gs = stempleSchiriRegel(gs);
    const neu = bucheKartenNachSpieltag(gs, vorschau([karte("gelb")]), "m2-1", ["d1"]);
    expect(sperreFuer(neu, "A", "m2-2")).toBeNull();
    expect(neu.seasonState.kartenKonto.spieler.A.karriere.gelb).toBe(5);
    expect(kartenSichtVon(neu, "A")?.gelbOffen).toBe(1);
  });

  it("abgesessene Sperren fliegen aus der Liste, der Zaehler bleibt", () => {
    let gs = bucheKartenNachSpieltag(spielstand(), vorschau([karte("rot")]), "md-1", ["d1"]);
    gs = bucheKartenNachSpieltag(gs, vorschau([karte("gelb", "B")], "time-trial", "d2"), "md-2", ["d2"]);
    expect(gs.seasonState.kartenKonto.sperren).toHaveLength(0);
    expect(gs.seasonState.kartenKonto.spieler.A.sperren).toBe(1);
  });

  it("nach Disziplin 1 des Sperr-Spieltags bleibt die Sperre: fuer Disziplin 2 ist er weiter nicht einsetzbar", () => {
    let gs = bucheKartenNachSpieltag(spielstand(), vorschau([karte("rot")]), "md-1", ["d1"]);
    gs = bucheKartenNachSpieltag(gs, vorschau([karte("gelb", "B")]), "md-2", ["d1"]);
    expect(sperreFuer(gs, "A", "md-2")).toMatchObject({ grund: "rot" });
    // Die Arena-Aufstellung fragt diese Menge: auch ein gesunder Gesperrter gehoert hinein, vor und nach D1.
    expect([...ermittleVerletzungsgesperrteAmSpieltag(gs, "md-2")]).toEqual(["T1::A"]);
  });
});

describe("Protokoll lesen", () => {
  const aufloesen = (name: string) => ({ Anna: { playerId: "A", teamId: "T1" }, Bert: { playerId: "B", teamId: "T2" } } as Record<string, { playerId: string; teamId: string }>)[name] ?? null;
  it("Namen werden Spieler-IDs, Unbekanntes faellt weg", () => {
    const k = kartenAusProtokoll([{ art: "rot", a: "Anna", b: "Bert", vorfall: "sturz" }, { art: "gelb", a: "Anna" }, { art: "blau", a: "Anna" }, { art: "gelb", a: "Niemand" }, null], aufloesen);
    expect(k).toEqual([
      { art: "rot", spielerId: "A", teamId: "T1", gegnerId: "B", vorfall: "sturz" },
      { art: "gelb", spielerId: "A", teamId: "T1", gegnerId: null, vorfall: null },
    ]);
    expect(kartenAusProtokoll("kaputt", aufloesen)).toEqual([]);
  });
  it("leseKarten verwirft Unbrauchbares", () => {
    expect(leseKarten([karte("rot"), { art: "x", spielerId: "A" }, { art: "gelb" }, null])).toHaveLength(1);
  });
});

describe("gesperrt = nicht einsetzbar, aber nicht verletzt", () => {
  beforeEach(() => { process.env.OLY_SCHIRI = "an"; });
  afterEach(() => { delete process.env.OLY_SCHIRI; });
  it("Verfuegbarkeit: unavailable mit Blocker, Verletzungsstatus gesund, nur am Sperr-Spieltag", () => {
    const gs = bucheKartenNachSpieltag(spielstand(), vorschau([karte("rot")]), "md-1", ["d1"]);
    const am = getPlayerAvailabilityView(gs, "A", "T1", "md-2");
    expect(am.isUnavailable).toBe(true);
    expect(am.blocker).toBe("player_injured_unavailable");
    expect(am.gesperrt).toEqual({ grund: "rot" });
    expect(am.injuryStatus).toBe("healthy");
    for (const md of ["md-1", "md-3"]) {
      const v = getPlayerAvailabilityView(gs, "A", "T1", md);
      expect(v.isUnavailable).toBe(false);
      expect(v.gesperrt).toBeUndefined();
    }
    expect(getPlayerAvailabilityView(gs, "B", "T2", "md-2").isUnavailable).toBe(false);
  });
});
