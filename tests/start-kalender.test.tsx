/**
 * Startseite mit Kalender (P8): nur neue Spiele, Kalenderzellen, nichts kommt dauernd wieder, eine Woche Derby-Vorlauf ohne
 * Meldung, und die Tutorial-Schritte dazu. In laufenden Spielständen bleibt die heutige Startseite.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { baueKartenInhalt } from "@/app/foundation/start-kalender/karten-inhalt";
import { useStartKalender, type StartKalenderAnschluss, type StartKalenderEingabe } from "@/app/foundation/start-kalender/use-start-kalender";
import type { GameInboxItem, GameState, KartenMerker } from "@/lib/data/olyDataTypes";
import { dreiKartenFuer } from "@/lib/foundation/drei-karten";
import { liesKartenMerker, setzeKartenMerker } from "@/lib/foundation/start-kalender/merker";
import { baueStartKalender } from "@/lib/foundation/start-kalender/modell";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { seitenTourenFuer, zaehleErsteSaisonSchritte } from "@/lib/tutorial/tutorial-logik";

const SPIELTAGE = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);

function stand(opts: { alt?: boolean; spieltag?: number } = {}): GameState {
  const spieltag = opts.spieltag ?? 4;
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: SPIELTAGE, currentMatchday: spieltag },
    matchdayState: { matchdayId: `md-${spieltag}`, status: "planning" },
    teams: [
      { teamId: "A-A", name: "Wranglers", humanControlled: true },
      { teamId: "B-B", name: "Black Panthers", humanControlled: false },
    ],
    players: [{ id: "p1", name: "Grimbolt" }],
    rosters: [{ teamId: "A-A", playerId: "p1", contractLength: 1 }],
    disciplines: [],
    seasonState: {
      seasonId: "season-1",
      schedule: SPIELTAGE.map((matchdayId) => ({ matchdayId, homeTeamId: "A-A", awayTeamId: "B-B" })),
      matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1", status: "preview_applied" }],
      teamControlSettings: { "A-A": { teamId: "A-A", controlMode: "manual", ownerId: "user_local" } },
    },
  } as unknown as GameState;
  return opts.alt ? roh : stempleSaisonKalenderNeuesSpiel(roh);
}

const angebot = (id: string, betrag: number): GameInboxItem => ({
  itemId: `angebot_vorgang:${id}`,
  saveId: "save",
  seasonId: "season-1",
  matchday: "md-4",
  teamId: "A-A",
  playerId: null,
  category: "transfer",
  severity: "info",
  title: id,
  description: "",
  targetView: "inboxV2",
  targetParams: { angebotId: id, betrag },
  status: "open",
  createdAt: "2026-12-27T00:00:00Z",
  source: "angebot_vorgang",
});

function anschluss(gameState: GameState, startseite: StartKalenderEingabe["startseite"] = null): StartKalenderAnschluss | null {
  let ergebnis: StartKalenderAnschluss | null = null;
  const eingabe: StartKalenderEingabe = {
    offen: true,
    gameState,
    teamId: "A-A",
    saveId: "save",
    roomContext: null,
    schreibgeschuetzt: false,
    startseite,
    verlauf: null,
    items: [],
    wasAnsteht: [],
    onZiel: () => {},
    weiter: { globalNextDisabled: false, globalNextLabel: "Arena öffnen", globalNextTitle: "", globalNextStatusClass: "is-ready", pflicht: false, ausloesen: () => {} },
    speichereMerker: () => {},
    speichereAnsage: async () => null,
    wege: {
      onTrainingModus: () => {},
      onStatus: () => {},
      onEreignisAntwort: async () => ({ ok: true }),
      onGelesen: () => {},
      onPostfach: () => {},
    },
    onAnsicht: () => {},
    onSpieler: () => {},
    onTeam: () => {},
    onNeuLaden: async () => {},
    onSponsor: () => {},
  };
  function Probe() {
    ergebnis = useStartKalender(eingabe);
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  return ergebnis;
}

describe("Startseite mit Kalender: nur neue Spiele", () => {
  it("laufende Spielstände bekommen nichts davon, die Schale behält ihre Startseite und Kopfzeile", () => {
    expect(kalenderFuer(stand({ alt: true }))).toBeNull();
    expect(anschluss(stand({ alt: true }))).toBeNull();
  });

  it("neue Spiele: Woche, Titel und „Weiter“ aus dem Kalender", () => {
    const a = anschluss(stand())!;
    expect(a.saisonKopf.gross).toBe("Woche 7 / 29");
    expect(a.saisonKopf.striche).toHaveLength(29);
    expect(a.breadcrumb).toEqual({ group: "Woche von Spieltag 4", view: "Start" });
    // Ohne Karten führt „Weiter“ zum nächsten Schritt der Saison.
    expect(a.takt?.label).toBe("Arena öffnen");
  });
});

describe("Kalenderzellen", () => {
  it("29 Wochen, Gegner aus dem Spielplan, Punkte aus dem Verlauf, auslaufende Verträge in der letzten Woche", () => {
    const gs = stand();
    const modell = baueStartKalender({
      gameState: gs,
      teamId: "A-A",
      kalender: kalenderFuer(gs)!,
      verlauf: { spieltage: [], byTeamId: { "A-A": [{ played: true, tagespunkte: 4, cumulativePoints: 4 }] } },
      teamFuer: () => ({ name: "Black Panthers", logoUrl: null, logoInitials: "BP" }),
    });
    expect(modell.zellen).toHaveLength(29);
    const ersterSpieltag = modell.zellen.find((z) => z.spieltag === 1)!;
    expect([ersterSpieltag.punkte, ersterSpieltag.gegner?.name, ersterSpieltag.stand]).toEqual([4, "Black Panthers", "vorbei"]);
    expect(modell.zellen.find((z) => z.nr === 29)!.auskunft).toEqual(["Abschiede", "Karriereenden und Verträge", "Ein Vertrag endet: Grimbolt"]);
    expect(modell.countdown).toBe("Noch 17 Spieltage, dann der große Abend");
  });
});

describe("Nichts kommt dauernd wieder", () => {
  const karten = (gs: GameState, items: GameInboxItem[], merker?: KartenMerker | null) => dreiKartenFuer({ gameState: gs, teamId: "A-A", items, merker })!;

  it("liegengelassen bleibt im Postfach; neuer Stand macht wieder eine Karte", () => {
    const erst = karten(stand(), [angebot("eins", 10)]);
    expect(erst.karten.map((k) => k.schluessel)).toEqual(["angebot:eins"]);
    const spaeter = karten(stand({ spieltag: 5 }), [angebot("eins", 10)], erst.merker);
    expect(spaeter.karten).toEqual([]);
    expect(spaeter.still.map((k) => k.schluessel)).toEqual(["angebot:eins"]);
    // Gleiche Sache, neue Meldung (z. B. Gegenforderung): wieder eine Karte.
    const neu = { ...angebot("eins", 12), itemId: "angebot_vorgang:eins:gegenforderung" };
    expect(karten(stand({ spieltag: 6 }), [neu], spaeter.merker).karten.map((k) => k.schluessel)).toEqual(["angebot:eins"]);
  });

  it("der Merker kommt geprüft in den Spielstand und ändert sonst nichts", () => {
    expect(liesKartenMerker({ seasonId: "season-1" })).toBeNull();
    const merker = liesKartenMerker({ seasonId: "season-1", woche: 7, vergeben: { markt: "angebot:eins", unsinn: "x" }, gezeigt: { "angebot:eins": "a" }, extra: 1 })!;
    expect(merker).toEqual({ seasonId: "season-1", woche: 7, vergeben: { markt: "angebot:eins" }, gezeigt: { "angebot:eins": "a" } });
    const gs = stand();
    const mit = setzeKartenMerker(gs, "A-A", merker);
    expect(mit.seasonState.kartenMerker?.["A-A"]).toEqual(merker);
    expect(setzeKartenMerker(mit, "A-A", merker)).toBe(mit);
  });
});

describe("Tutorial", () => {
  it("die Kalender-Kapitel und -Seiten gibt es nur in neuen Spielen", () => {
    const neu = zaehleErsteSaisonSchritte(stand(), "A-A");
    const alt = zaehleErsteSaisonSchritte(stand({ alt: true }), "A-A");
    expect(neu.kapitel).toBe(alt.kapitel + 1);
    const ids = (gs: GameState) => seitenTourenFuer(gs).map((t) => t.id);
    expect(ids(stand())).toContain("start-kalender");
    expect(ids(stand())).not.toContain("start");
    expect(ids(stand({ alt: true }))).toContain("start");
    expect(ids(stand({ alt: true }))).not.toContain("start-kalender");
  });
});

describe("Kurze Karte beim Kaufangebot", () => {
  it("Betrag und Name im Titel, der Klub im Satz, die Kaderwarnung bleibt", () => {
    const gs = stand();
    const mitAngebot = {
      ...gs,
      players: [{ id: "p1", name: "Grimbolt", gender: "m" }],
      seasonState: { ...gs.seasonState, angebote: [{ id: "eins", seasonId: "season-1", kaeuferTeamId: "B-B", verkaeuferTeamId: "A-A", playerId: "p1", status: "offen" }] },
    } as unknown as GameState;
    const item = { ...angebot("eins", 31), targetParams: { angebotId: "eins", rolle: "verkaeufer", angebotStatus: "offen", betrag: 31, marktwert: 33.3, gegenVorschlag: 36.6, kaderWarnung: "Danach hast du nur 11 Spieler. Hol bis zum Saisonwechsel Ersatz." } };
    const karte = dreiKartenFuer({ gameState: mitAngebot, teamId: "A-A", items: [item] })!.karten[0]!;
    const inhalt = baueKartenInhalt({ gameState: mitAngebot, teamId: "A-A", karte, items: [item] })!;
    expect([inhalt.titel, inhalt.warnung]).toEqual(["31,0 C für Grimbolt", "Danach hast du nur 11 Spieler."]);
    // Zeigt eine frühere Karte den Spieler schon, nimmt diese das Wappen des Käufers.
    const zweite = baueKartenInhalt({ gameState: mitAngebot, teamId: "A-A", karte, items: [item], belegt: new Set([inhalt.bild.src!]) })!;
    expect(zweite.bild.src).not.toBe(inhalt.bild.src);
    expect(inhalt.satz).toContain("Black Panthers will ihn haben. Marktwert 33,3 C.");
  });
});

describe("Minuskarten auf der Startseite", () => {
  const startseite = (dringend: boolean) =>
    ({ naechster: null, zeilen: [], ligaName: "", neu: { aufstellung: {}, minusHinweis: "3 offen, liegen lassen kostet 12 P.", minusDringend: dringend } }) as unknown as StartKalenderEingabe["startseite"];
  const html = (spieltag: number, dringend = false) => renderToStaticMarkup(createElement(() => anschluss(stand({ spieltag }), startseite(dringend))!.seite as never));

  it("in der Hinrunde still, ab der Rückrunde vorgewarnt, heute fällig auffällig", () => {
    expect(html(4)).not.toContain("start-minuskarten");
    expect(html(14)).toContain("Minuskarten: 3 offen");
    expect(html(14)).not.toContain("is-dringend");
    expect(html(4, true)).toContain("skal-minus is-dringend");
  });
});
