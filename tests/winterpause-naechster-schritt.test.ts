/**
 * Zwei Befunde aus einem Testspiel: (A) Die Winterseite nennt den nächsten Klick nach einem Ja (Gespräch, Bestätigung) und den richtigen
 * Zeitpunkt; (B) „Die KI soll das machen“ beantwortet Angebote an das eigene Team wie ein KI-Klub, mit Handschlag- und Kader-Schutz.
 */
import { describe, expect, it } from "vitest";

import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { winterNaechsteSchritte, winterpauseBrett } from "@/lib/foundation/saison-woche/winterpause-brett";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { kiBeantwortetAnfragen } from "@/lib/market/ki-antwortet-angebote";
import { vormerkUebersicht } from "@/lib/market/vormerk-liste";
import { stempleAbschlussBestaetigungNeuesSpiel } from "@/lib/resolve/abschluss-bestaetigung";
import { stempleAngebotVorgang } from "@/lib/resolve/angebot-vorgang";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { stempleTransferMitte } from "@/lib/resolve/transfer-mitte";
import { stempleVerhandlungSpielerNeuesSpiel } from "@/lib/resolve/verhandlung-spieler";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const EIGENE = Array.from({ length: 14 }, (_, i) => `e${i + 1}`);

const angebot = (id: string, kaeufer: string, verkaeufer: string, playerId: string, betrag: number, extra: Partial<AngebotVorgangRecord> = {}): AngebotVorgangRecord =>
  ({ id, seasonId: "season-1", anbieterart: "ki", kaeuferTeamId: kaeufer, verkaeuferTeamId: verkaeufer, playerId, activePlayerId: `r-${playerId}`, betrag, status: "offen", reserviert: betrag, gestelltAm: "md-11", ...extra }) as unknown as AngebotVorgangRecord;

/** Winterpause Woche 1 (erste Hälfte gespielt, Fenster zur Saisonmitte offen): Chris führt T-A, T-KI und T-K2 sind KI. */
function spiel(angebote: AngebotVorgangRecord[], currentMatchday = 11): GameState {
  const teams = ["T-A", "T-KI", "T-K2"].map((teamId) => ({ teamId, name: teamId, cash: 500, humanControlled: teamId === "T-A" })) as unknown as GameState["teams"];
  const ids = [...EIGENE, "x1"];
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: MD, currentMatchday },
    matchdayState: { matchdayId: `md-${currentMatchday}`, status: "planning" },
    teams,
    players: ids.map((id) => ({ id, name: id, gender: "female", marketValue: 10 })),
    rosters: ids.map((id) => ({ id: `r-${id}`, teamId: id === "x1" ? "T-KI" : "T-A", playerId: id, contractLength: 3, salary: 1, purchasePrice: 8 })),
    disciplines: [],
    teamIdentities: [],
    transferHistory: [],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: MD.slice(0, currentMatchday - 1).map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
      standings: {},
      teamControlSettings: applyChrisFrankyOwnershipToTeamControlSettings(teams, ["T-A"], [], null, []),
      angebote,
    },
  } as unknown as GameState;
  return stempleTransferMitte(stempleAbschlussBestaetigungNeuesSpiel(stempleVerhandlungSpielerNeuesSpiel(stempleAngebotVorgang(stempleSaisonKalenderNeuesSpiel(roh)))));
}

const gekauft = (spieler: AngebotVorgangRecord["spieler"]) => angebot("k1", "T-A", "T-KI", "x1", 12, { anbieterart: "mensch", status: "angenommen", spieler });

describe("Winterpause: nächster Schritt nach einem Ja", () => {
  it("der Klub ist einig: Gespräch, danach Bestätigen", () => {
    const einig = spiel([gekauft({ phase: "offen" })]);
    expect(winterNaechsteSchritte(einig, "T-A")).toEqual([{ playerId: "x1", art: "gespraech", seite: "kauf" }]);
    expect(winterpauseBrett(einig, "T-A", 2).bahnen.find((b) => b.playerId === "x1")!.stand.typ).toBe("gespraech");

    const danach = spiel([gekauft({ phase: "standard" })]);
    expect(winterNaechsteSchritte(danach, "T-A")).toEqual([{ playerId: "x1", art: "bestaetigen", seite: "kauf" }]);
    expect(winterpauseBrett(danach, "T-A", 2).bahnen.find((b) => b.playerId === "x1")!.satz).toContain("Fehlt nur dein Ja");
  });

  it("nichts zu tun: ohne Einigung, und für fremde Teams", () => {
    expect(winterNaechsteSchritte(spiel([angebot("k1", "T-A", "T-KI", "x1", 12, { anbieterart: "mensch" })]), "T-A")).toEqual([]);
    expect(winterNaechsteSchritte(spiel([gekauft({ phase: "offen" })]), "T-KI")).toEqual([]);
  });

  it("im offenen Winterfenster kommt eine Zusage sofort, nicht erst zum Saisonwechsel", () => {
    const zeile = (gs: GameState) => vormerkUebersicht(gs, "T-A").zeilen.find((z) => z.playerId === "x1")!;
    expect(zeile(spiel([gekauft({ phase: "offen" })])).fensterText).toBe("sofort");
    expect(zeile(spiel([gekauft({ phase: "offen" })], 5)).fensterText).toBe("zur Saisonmitte");
  });
});

describe("„Die KI soll das machen“: Angebote an das eigene Team", () => {
  it("beantwortet sie, verkauft einen Spieler nur einmal und ändert den Steuermodus nicht", () => {
    const stand = spiel([angebot("a1", "T-KI", "T-A", "e1", 60), angebot("a2", "T-K2", "T-A", "e1", 90), angebot("a3", "T-KI", "T-A", "e2", 1)]);
    const ergebnis = kiBeantwortetAnfragen(stand, "s", "T-A");
    const nach = new Map(ergebnis.gameState.seasonState.angebote!.map((a) => [a.id, a.status]));
    expect(nach.get("a2")).toBe("angenommen");
    expect(nach.get("a1")).toBe("abgelehnt");
    expect(nach.get("a3")).not.toBe("offen");
    expect(ergebnis).toMatchObject({ angenommen: 1, offen: 0 });
    expect(ergebnis.gameState.seasonState.teamControlSettings).toEqual(stand.seasonState.teamControlSettings);
    expect(ergebnis.gameState.teams).toEqual(stand.teams);
  });

  it("gibt wie ein KI-Klub niemanden unter den Mindestkader ab", () => {
    const voll = spiel([angebot("a1", "T-KI", "T-A", "e1", 90)]);
    const knapp = { ...voll, rosters: voll.rosters.filter((r) => r.teamId !== "T-A" || r.playerId === "e1" || r.playerId === "e2") } as GameState;
    const ergebnis = kiBeantwortetAnfragen(knapp, "s", "T-A");
    expect(ergebnis.gameState.seasonState.angebote![0]!.status).toBe("abgelehnt");
    expect(ergebnis.angenommen).toBe(0);
  });

  it("fasst nur Angebote an dieses Team an und lässt aus, was ausgelassen werden soll", () => {
    const stand = spiel([angebot("a1", "T-KI", "T-A", "e1", 90), angebot("k1", "T-A", "T-KI", "x1", 12, { anbieterart: "mensch" })]);
    const ergebnis = kiBeantwortetAnfragen(stand, "s", "T-A", () => true);
    expect(ergebnis.gameState).toBe(stand);
    expect(kiBeantwortetAnfragen(stand, "s", "T-A").gameState.seasonState.angebote!.find((a) => a.id === "k1")!.status).toBe("offen");
  });
});
