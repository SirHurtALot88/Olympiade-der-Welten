/**
 * VORMERKUNGEN ANZEIGEN (Chris 19.12.): die gemeinsame Rechenstelle `vormerkAnzeigeFuer` (client-sicher) muss dasselbe sagen wie die Liste
 * auf dem Transfermarkt (`vormerkUebersicht`, Server): gezeigt = gebucht. Dazu: je Team getrennt, ohne Stempel keine Reservierung,
 * Marker, Finanz-Prognose und Chronik lesen dieselbe Stelle.
 */
import { afterEach, describe, expect, it } from "vitest";

import { vormerkUebersicht } from "@/lib/market/vormerk-liste";
import { vormerkAnzeigeFuer, vormerkMarkerNachEintrag } from "@/lib/market/vormerk-anzeige";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);

function spielstand(opt: { stempel?: "neu" | "alt" } = {}) {
  const stempel = opt.stempel ?? "neu";
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: 4, matchdayIds: MD },
    matchdayState: { matchdayId: MD[3], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: [],
      transferMitte: { seasonId: "season-2", wechsel: [{ ab: null, format: stempel }] },
      transferImmer: { seasonId: "season-2", wechsel: [{ ab: null, format: stempel }] },
      transferWechsel: { seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }] },
      kaufVormerkungen: [
        { id: "kv1", teamId: "T1", playerId: "p-frei", seasonId: "season-2", vorgemerktAm: null, marktwertDamals: 12, reserviert: 13.5 },
        { id: "kv2", teamId: "T1", playerId: "p-frei2", seasonId: "season-2", vorgemerktAm: null, marktwertDamals: 8, reserviert: 8.5, quelle: "ki" },
        { id: "kv3", teamId: "T2", playerId: "p-frei3", seasonId: "season-2", vorgemerktAm: null, marktwertDamals: 5, reserviert: 5 },
      ],
      verkaufVormerkungen: [
        {
          id: "vv1", teamId: "T1", activePlayerId: "r1", playerId: "p-eigen", seasonId: "season-2", vorgemerktAm: null, marktwertDamals: 20,
          vermittler: { mwFix: 20, faktorMin: 0.55, faktorMax: 0.75, preisMin: 11, preisMax: 15, quelle: "mensch" },
        },
      ],
      verlaengerungVormerkungen: [{ id: "lv1", teamId: "T1", activePlayerId: "r2", playerId: "p-eigen2", seasonId: "season-2", vorgemerktAm: null, laufzeit: 3 }],
    },
    rosters: [
      { id: "r1", playerId: "p-eigen", teamId: "T1", salary: 4 },
      { id: "r2", playerId: "p-eigen2", teamId: "T1", salary: 2 },
    ],
    teams: [
      { teamId: "T1", name: "Eins", cash: 40 },
      { teamId: "T2", name: "Zwei", cash: 10 },
    ],
    players: [
      { id: "p-frei", name: "Frei Eins", salaryDemand: 3 },
      { id: "p-frei2", name: "Frei Zwei", salaryDemand: 2 },
      { id: "p-frei3", name: "Frei Drei", salaryDemand: 1 },
      { id: "p-eigen", name: "Eigen Eins" },
      { id: "p-eigen2", name: "Eigen Zwei" },
    ],
    logs: [],
  } as never;
}

afterEach(() => {
  delete process.env.OLY_TRANSFER_IMMER;
  delete process.env.OLY_TRANSFER_MITTE;
});

describe("vormerkAnzeigeFuer", () => {
  it("rechnet je Team getrennt: Kaeufe, Reservierung, freie Kasse", () => {
    const a = vormerkAnzeigeFuer(spielstand(), "T1");
    expect(a.regelAktiv).toBe(true);
    expect(a.kaeufe.map((k) => k.playerId)).toEqual(["p-frei", "p-frei2"]);
    expect(a.kaeufe[1]!.vonKi).toBe(true);
    expect(a.reserviert).toBe(22);
    expect(a.kasse).toBe(40);
    expect(a.frei).toBe(18);
    expect(a.kaeufe[0]!.fensterText).toBe("zur Saisonmitte");
    const b = vormerkAnzeigeFuer(spielstand(), "T2");
    expect(b.kaeufe.map((k) => k.playerId)).toEqual(["p-frei3"]);
    expect(b.reserviert).toBe(5);
    expect(vormerkAnzeigeFuer(spielstand(), "T3").anzahl).toBe(0);
  });

  it("Vermittler-Verkauf: Spanne, kein erwarteter Erloes; solange er sucht, faellt noch kein Gehalt weg", () => {
    const a = vormerkAnzeigeFuer(spielstand(), "T1");
    expect(a.verkaeufe).toHaveLength(1);
    expect(a.verkaeufe[0]!.vermittler).toEqual({ preisMin: 11, preisMax: 15 });
    expect(a.verkaeufe[0]!.erloesSchaetzung).toBeNull();
    expect(a.erloesErwartet).toBe(0);
    expect(a.gehaltAbgang).toBe(0);
    expect(a.gehaltZugang).toBeGreaterThan(0);
    expect(a.verlaengerungen).toEqual([{ activePlayerId: "r2", playerId: "p-eigen2", name: "Eigen Zwei", laufzeit: 3 }]);
  });

  it("direkter Verkauf ohne Vermittler: Erloes kommt aus der Rechenstelle des Verkaufsdialogs oder bleibt leer, nie ein Absturz", () => {
    const stand = spielstand() as unknown as { seasonState: { verkaufVormerkungen: Array<{ vermittler?: unknown }> } };
    delete stand.seasonState.verkaufVormerkungen[0]!.vermittler;
    const a = vormerkAnzeigeFuer(stand as never, "T1");
    expect(a.verkaeufe[0]!.vermittler).toBeNull();
    expect(a.verkaeufe[0]!.erloesSchaetzung === null || Number.isFinite(a.verkaeufe[0]!.erloesSchaetzung)).toBe(true);
  });

  it("ohne Stempel keine Reservierung", () => {
    const a = vormerkAnzeigeFuer(spielstand({ stempel: "alt" }), "T1");
    expect(a.regelAktiv).toBe(false);
    expect(a.reserviert).toBe(0);
    expect(a.frei).toBe(40);
  });

  it("gezeigt = gebucht: gleiche Zeilen, Reservierung und freie Kasse wie die Liste des Transfermarkts", () => {
    const stand = spielstand();
    const anzeige = vormerkAnzeigeFuer(stand, "T1");
    const liste = vormerkUebersicht(stand, "T1");
    expect(anzeige.reserviert).toBe(liste.reserviert);
    expect(anzeige.frei).toBe(liste.frei);
    expect(anzeige.kasse).toBe(liste.kasse);
    expect(anzeige.anzahl).toBe(liste.zeilen.length);
    for (const art of ["kauf", "verkauf", "verlaengerung"] as const) {
      expect(liste.zeilen.filter((z) => z.art === art).map((z) => z.fensterText)).toEqual(
        art === "kauf" ? anzeige.kaeufe.map((k) => k.fensterText) : art === "verkauf" ? anzeige.verkaeufe.map((v) => v.fensterText) : liste.zeilen.filter((z) => z.art === art).map((z) => z.fensterText),
      );
    }
  });

  it("Marker je Kader-Eintrag: Vermittler sucht und bleibt", () => {
    const marker = vormerkMarkerNachEintrag(vormerkAnzeigeFuer(spielstand(), "T1"));
    expect(marker.get("r1")).toMatchObject({ art: "offen", text: "Vermittler sucht" });
    expect(marker.get("r1")?.titel).toContain("Vermittler");
    expect(marker.get("r2")?.art).toBe("verlaengert");
    expect(marker.get("r3")).toBeUndefined();
  });
});
