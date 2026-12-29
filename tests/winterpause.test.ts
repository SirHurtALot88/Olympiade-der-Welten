/**
 * WINTERPAUSE (P5): Brett, Zurückstellen, Spieltag-Sperre, Wochenende, und dass Spielstände ohne Kalender alles behalten.
 */
import { describe, expect, it } from "vitest";

import { aktiveWochenSeite } from "@/app/foundation/saison-woche/wochen-seiten";
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import {
  holeWinterAnfrage,
  merkeWinterZeilen,
  notiereWinterWoche,
  sageKleineAnfragenAb,
  setzeWinterRuht,
  winterpauseBrett,
  winterZeilen,
} from "@/lib/foundation/saison-woche/winterpause-brett";
import { gebotVorschlag, halbzeitStand, preisVorschlag } from "@/lib/foundation/saison-woche/winterpause-spalte";
import { angebotGrundText } from "@/lib/market/angebot-lesen";
import { winterKaeuferAntwortet } from "@/lib/market/angebot-vorgang";
import { kiMachtDieWinterWoche } from "@/lib/season/winterpause-ki";
import type { PersistenceService } from "@/lib/persistence/types";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { meldeKalenderFertig } from "@/lib/season/kalender-halt";
import { kalenderSperrtSpieltag } from "@/lib/season/kalender-sperre";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { offenerWinterDurchgang } from "@/lib/season/winter-durchgang";
import { holeWinterDurchgangNach, verfalleOffeneDerMenschen } from "@/lib/season/winterpause-wirkung";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);

const angebot = (id: string, kaeufer: string, verkaeufer: string, playerId: string, betrag: number): AngebotVorgangRecord =>
  ({ id, seasonId: "season-1", anbieterart: "ki", kaeuferTeamId: kaeufer, verkaeuferTeamId: verkaeufer, playerId, activePlayerId: `r-${playerId}`, betrag, status: "offen", reserviert: betrag, gestelltAm: "md-11" }) as unknown as AngebotVorgangRecord;

/** Chris führt T-A, der Rest ist KI, erste Hälfte gespielt, Winterpause Woche 1. */
function spiel({ mitKalender = true, angebote = [angebot("a1", "T-KI", "T-A", "p1", 12)] }: { mitKalender?: boolean; angebote?: AngebotVorgangRecord[] } = {}): GameState {
  const teams = ["T-A", "T-KI"].map((teamId) => ({ teamId, name: teamId, cash: 50 })) as unknown as GameState["teams"];
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: MD, currentMatchday: 11 },
    matchdayState: { matchdayId: "md-11", status: "planning" },
    teams,
    players: ["p1", "p2", "p3"].map((id) => ({ id, name: id, gender: "female", marketValue: 10 })),
    rosters: [
      { id: "r-p1", teamId: "T-A", playerId: "p1", contractLength: 3, salary: 2 },
      { id: "r-p2", teamId: "T-A", playerId: "p2", contractLength: 1, salary: 1.5 },
      { id: "r-p3", teamId: "T-KI", playerId: "p3", contractLength: 3, salary: 3 },
    ],
    disciplines: [],
    teamIdentities: [],
    transferHistory: [],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: MD.slice(0, 10).map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
      standings: { "T-A": { rank: 2, points: 43 }, "T-KI": { rank: 1, points: 50 } },
      teamControlSettings: applyChrisFrankyOwnershipToTeamControlSettings(teams, ["T-A"], [], null, []),
      angebote,
    },
  } as unknown as GameState;
  if (!mitKalender) return roh;
  const gestempelt = stempleSaisonKalenderNeuesSpiel(roh);
  // Preseason und erste Hälfte sind durch (Wochen 1 bis 13).
  return { ...gestempelt, seasonState: { ...gestempelt.seasonState, kalender: { seasonId: "season-1", erledigtBis: 13 } } };
}

describe("Winterpause: Spielstände ohne Kalender bleiben, wie sie waren", () => {
  it("keine Sperre, keine Seite, kein Merker", () => {
    const alt = spiel({ mitKalender: false });
    expect(kalenderFuer(alt)).toBeNull();
    expect(kalenderSperrtSpieltag(alt)).toBe(false);
    expect(aktiveWochenSeite(alt, null)).toBeNull();
    expect(alt.seasonState.winterpause).toBeUndefined();
  });
});

describe("Winterpause: Brett", () => {
  it("drei Zeilen: Anfrage, Vertrag; Zurückstellen und Merken überleben", () => {
    const gs = spiel();
    expect(kalenderFuer(gs)!.aktuell).toMatchObject({ art: "winterpause", imBlock: 1 });
    expect(aktiveWochenSeite(gs, null)).not.toBeNull();
    const brett = winterpauseBrett(gs, "T-A", 1);
    expect(brett.bahnen.map((b) => [b.art, b.playerId, b.stand.typ])).toEqual([
      ["verkauf", "p1", "anfrage"],
      ["vertrag", "p2", "vertrag"],
    ]);
    expect(brett.anfragen).toBe(1);

    const gemerkt = merkeWinterZeilen(gs, "T-A", 1);
    const ruht = setzeWinterRuht(gemerkt, "T-A", "p2", true, 1);
    expect(winterpauseBrett(ruht, "T-A", 1).bahnen[1]!.stand.typ).toBe("ruht");
    expect(winterpauseBrett(setzeWinterRuht(ruht, "T-A", "p2", false, 1), "T-A", 1).bahnen[1]!.stand.typ).toBe("vertrag");

    // Eine beantwortete Anfrage bleibt als Zeile stehen.
    const abgelehnt = { ...gemerkt, seasonState: { ...gemerkt.seasonState, angebote: [{ ...angebot("a1", "T-KI", "T-A", "p1", 12), status: "abgelehnt" as const }] } };
    expect(winterZeilen(abgelehnt, "T-A", 1).map((z) => z.playerId)).toEqual(["p1", "p2"]);
    expect(winterpauseBrett(abgelehnt, "T-A", 1).bahnen[0]!.stand).toMatchObject({ typ: "erledigt", ton: "aus" });
  });

  it("ein neues Angebot verdrängt zurückgestellte Verträge und geht nie unter; das Zurückstellen bleibt gemerkt", () => {
    const basis = spiel({ angebote: [] });
    const namen = ["v1", "v2", "v3", "v4"];
    const gs = {
      ...basis,
      players: [...basis.players, ...namen.map((id) => ({ id, name: id, gender: "female", marketValue: 20 }))],
      rosters: [...basis.rosters.filter((r) => r.playerId !== "p2"), ...namen.map((id) => ({ id: `r-${id}`, teamId: "T-A", playerId: id, contractLength: 1, salary: 2 }))],
    } as unknown as GameState;
    let stand = merkeWinterZeilen(gs, "T-A", 1);
    expect(winterZeilen(stand, "T-A", 1)).toHaveLength(4);
    for (const id of namen) stand = setzeWinterRuht(stand, "T-A", id, true, 1);
    const neu = { ...stand, seasonState: { ...stand.seasonState, angebote: [angebot("a9", "T-KI", "T-A", "p1", 12)] } };
    const sichtbar = winterZeilen(neu, "T-A", 2).map((z) => z.playerId);
    expect(sichtbar).toHaveLength(4);
    expect(sichtbar).toContain("p1");
    const danach = merkeWinterZeilen(neu, "T-A", 2).seasonState.winterpause!.teams["T-A"]!;
    expect(danach.filter((z) => z.ruht)).toHaveLength(4);
  });

  it("eine Anfrage für jemanden mit gemerkter Vertragsbahn liegt nicht verdeckt dahinter", () => {
    const basis = spiel({ angebote: [] });
    const gs = {
      ...basis,
      players: [...basis.players, { id: "v1", name: "v1", gender: "female", marketValue: 20 }],
      rosters: [...basis.rosters, { id: "r-v1", teamId: "T-A", playerId: "v1", contractLength: 1, salary: 2 }],
    } as unknown as GameState;
    const stand = setzeWinterRuht(merkeWinterZeilen(gs, "T-A", 1), "T-A", "v1", true, 1);
    expect(stand.seasonState.winterpause!.teams["T-A"]!.find((z) => z.playerId === "v1")?.art).toBe("vertrag");
    const neu = { ...stand, seasonState: { ...stand.seasonState, angebote: [angebot("a9", "T-KI", "T-A", "v1", 19)] } };
    const bahn = winterpauseBrett(neu, "T-A", 2).bahnen.find((b) => b.playerId === "v1")!;
    expect(bahn.art).toBe("verkauf");
    expect(bahn.stand.typ).toBe("anfrage");
  });

  it("Notiz am Wochenende, Verfall offener Menschen-Vorgänge nach Woche 3", () => {
    const gs = notiereWinterWoche(spiel(), 1);
    expect(gs.seasonState.winterpause!.teams["T-A"]![0]!.wochen[1]).toContain("Anfrage");
    const verfallen = verfalleOffeneDerMenschen(spiel());
    expect(verfallen.seasonState.angebote![0]!.status).toBe("verfallen");
  });
});

describe("Winterpause: Spieltag bleibt zu, bis die drei Wochen vorbei sind", () => {
  it("drei Mal Fertig, dann ist der Spieltag frei", () => {
    let gs = spiel({ angebote: [] });
    for (const imBlock of [1, 2, 3]) {
      const woche = kalenderFuer(gs)!.aktuell;
      expect(woche).toMatchObject({ art: "winterpause", imBlock });
      expect(kalenderSperrtSpieltag(gs)).toBe(true);
      const antwort = meldeKalenderFertig(gs, { teamId: "T-A", wocheNr: woche.nr }, null);
      if (!antwort.ok) throw new Error(antwort.grund);
      gs = antwort.gameState;
    }
    expect(kalenderFuer(gs)!.aktuell.art).toBe("spieltag");
    expect(kalenderSperrtSpieltag(gs)).toBe(false);
  });
});

describe("Winterpause: Vorschläge und Halbzeit", () => {
  it("Preis über Marktwert, Gebot aus der sichtbaren Spanne, Platz in der Tabelle", () => {
    expect(preisVorschlag(10, 12)).toBe(13);
    expect(preisVorschlag(10, 50)).toBe(40);
    expect(gebotVorschlag({ von: 6, bis: 12 })).toBe(9);
    expect(halbzeitStand(spiel(), "T-A")).toMatchObject({ platz: 2, punkte: 43 });
  });
});

describe("Winterpause: genannter Preis", () => {
  // Marktwert 10: der Klub bot 9, du nennst deinen Preis.
  const gefordert = (gegen: number, runde = 1): AngebotVorgangRecord => ({ ...angebot("a1", "T-KI", "T-A", "p1", 9), status: "gegenforderung", gegenBetrag: gegen, runde });

  it("fair gefordert: der Klub bietet dagegen", () => {
    const neu = winterKaeuferAntwortet(spiel(), gefordert(11))!;
    expect(neu.status).toBe("offen");
    expect(neu.betrag).toBeGreaterThan(9);
    expect(neu.betrag).toBeLessThan(11);
    expect(neu.runde).toBe(2);
    expect(neu.gegenBetrag).toBeNull();
  });

  it("klar ueberzogen: er steigt aus, mit Grund aus deiner Sicht", () => {
    const neu = winterKaeuferAntwortet(spiel(), gefordert(16))!;
    expect(neu).toMatchObject({ status: "abgelehnt", grund: "ki_zu_teuer", reserviert: 0 });
  });

  it("zweite Runde oder bezahlbarer Preis: der normale Weg entscheidet", () => {
    expect(winterKaeuferAntwortet(spiel(), gefordert(11, 2))).toBeNull();
    expect(winterKaeuferAntwortet(spiel(), gefordert(9.5))).toBeNull();
  });
});

describe("Winterpause: kleine Anfragen", () => {
  const klein = () => spiel({ angebote: [angebot("a1", "T-KI", "T-A", "p1", 6)] });

  it("zählt nicht als Anfrage, ist zurückholbar und wird sonst am Wochenende abgesagt", () => {
    const brett = winterpauseBrett(klein(), "T-A", 1);
    expect(brett.anfragen).toBe(0);
    expect(brett.abgesagt.map((a) => a.angebotId)).toEqual(["a1"]);
    expect(brett.bahnen.map((b) => b.art)).toEqual(["vertrag"]);

    const zurueck = holeWinterAnfrage(klein(), "T-A", "a1");
    expect(winterpauseBrett(zurueck, "T-A", 1)).toMatchObject({ anfragen: 1, abgesagt: [] });
    // Der Merker überlebt das Merken der Zeilen.
    expect(winterpauseBrett(merkeWinterZeilen(zurueck, "T-A", 1), "T-A", 1).abgesagt).toEqual([]);
    expect(sageKleineAnfragenAb(zurueck).seasonState.angebote![0]!.status).toBe("offen");

    const nach = sageKleineAnfragenAb(klein()).seasonState.angebote![0]!;
    expect(nach).toMatchObject({ status: "abgelehnt", grund: "klein_abgesagt" });
    expect(angebotGrundText(nach.grund)).toContain("Assistentin");
  });
});

describe("Winterpause: „Die KI soll das machen“", () => {
  it("beantwortet die Anfrage und ändert den Steuermodus nicht", () => {
    let stand = spiel();
    const persistence = {
      getSaveById: () => ({ saveId: "s", status: "active", gameState: stand }),
      saveSingleplayerState: (_id: string, neu: GameState) => {
        stand = neu;
      },
    } as unknown as PersistenceService;
    const vorher = stand.seasonState.teamControlSettings;
    kiMachtDieWinterWoche({ saveId: "s", persistence, teamId: "T-A", woche: 1 });
    expect(stand.seasonState.angebote![0]!.status).not.toBe("offen");
    expect(stand.seasonState.teamControlSettings).toEqual(vorher);
  });
});

describe("Winterpause: Neustart zwischen „Fertig“ und dem Durchgang der Klubs", () => {
  it("der Durchgang wird genau einmal nachgeholt", () => {
    const vorher = spiel();
    const antwort = meldeKalenderFertig(vorher, { teamId: "T-A", wocheNr: kalenderFuer(vorher)!.aktuell.nr }, null);
    if (!antwort.ok) throw new Error(antwort.grund);
    // Ab hier „stirbt“ der Server: gespeichert ist die geschlossene Woche samt Merker, gerechnet noch nichts.
    let stand = antwort.gameState;
    expect(offenerWinterDurchgang(stand)).toBe(1);
    let geschrieben = 0;
    const persistence = {
      getSaveById: () => ({ saveId: "winter-neustart", status: "active", gameState: stand }),
      saveSingleplayerState: (_id: string, neu: GameState) => {
        stand = neu;
        geschrieben += 1;
      },
    } as unknown as PersistenceService;

    expect(holeWinterDurchgangNach("winter-neustart", persistence)).toBe(true);
    expect(offenerWinterDurchgang(stand)).toBeNull();
    expect(stand.seasonState.winterpause!.teams["T-A"]![0]!.wochen[1]).toContain("Anfrage");

    const bisher = geschrieben;
    expect(holeWinterDurchgangNach("winter-neustart", persistence)).toBe(false);
    expect(geschrieben).toBe(bisher);
  });
});
