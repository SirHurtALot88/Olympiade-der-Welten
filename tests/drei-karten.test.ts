/**
 * Drei Karten (26.12., `lib/foundation/drei-karten.ts`): höchstens eine je Bereich, Pflicht und Routine außerhalb, kein Nachrücken
 * nach der Antwort, nur mit Saisonkalender.
 */
import { describe, expect, it } from "vitest";
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { buildEreignisMeldungen } from "@/lib/ereignisse/meldungen";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { dreiKartenFuer } from "@/lib/foundation/drei-karten";
import { antwortMarke } from "@/lib/foundation/inbox-antwort";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";

const SPIELTAGE = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);

type Opts = { alt?: boolean; eintraege?: EreignisEintrag[]; settings?: object; gutscheine?: number; offeneKiste?: boolean; spieltag?: number };

function stand(opts: Opts = {}): GameState {
  const spieltag = opts.spieltag ?? 4;
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "s1", matchdayIds: SPIELTAGE, currentMatchday: spieltag },
    matchdayState: { matchdayId: `md-${spieltag}`, status: "planning" },
    teams: [{ teamId: "A-A", name: "A", humanControlled: true }],
    players: [],
    rosters: [],
    seasonState: {
      seasonId: "s1",
      matchdayResults: [],
      teamControlSettings: { "A-A": { teamId: "A-A", controlMode: "manual", ownerId: "user_local", ...opts.settings } },
      ausruestungRegel: { seasonId: "s1", wechsel: [{ ab: null, besitz: true, wirkung: "keine", schmiede: 0, effekte: "aus" }] },
      ...(opts.eintraege ? { ereignisBuch: { version: 1, eintraege: opts.eintraege } } : {}),
    },
    ausruestung: {
      version: 1,
      saat: "x",
      spieltage: 0,
      gebucht: {},
      platzierungGebucht: {},
      teams: {
        "A-A": {
          ruhm: 100,
          teile: 0,
          lager: [],
          gutscheine: { holz: opts.gutscheine ?? 0, eisen: 0, gold: 0 },
          offeneKiste: opts.offeneKiste ? ({ truhe: "holz", funde: [] } as never) : null,
          kisten: 0,
          letztesRuhmGold: null,
          verlauf: [],
        },
      },
    },
  } as unknown as GameState;
  return opts.alt ? roh : stempleSaisonKalenderNeuesSpiel(roh);
}

function brief(nr: string, extra: Partial<EreignisEintrag> = {}): EreignisEintrag {
  return {
    id: `s1:4:A-A:${nr}`,
    katalogNr: nr,
    ebene: "spieler",
    absender: "kabine",
    art: "brief",
    pflicht: false,
    teamId: "A-A",
    seasonId: "s1",
    spieltag: 4,
    matchdayId: "md-4",
    platz: "spieler",
    titel: nr,
    optionen: [{ id: "a", label: "A", detail: "", folgen: [{ art: "vertrauen", punkte: 1 }] }],
    standardOptionId: "a",
    fristSpieltage: 2,
    ...extra,
  };
}

function meldung(source: string, id: string, targetParams: GameInboxItem["targetParams"] = {}, extra: Partial<GameInboxItem> = {}): GameInboxItem {
  return {
    itemId: `${source}:${id}`,
    saveId: "save",
    seasonId: "s1",
    matchday: "md-4",
    teamId: "A-A",
    playerId: null,
    category: "transfer",
    severity: "info",
    title: id,
    description: "",
    targetView: "inboxV2",
    targetParams,
    status: "open",
    createdAt: "2026-12-26T00:00:00Z",
    source,
    ...extra,
  };
}

const angebot = (id: string, betrag: number) => meldung("angebot_vorgang", id, { angebotId: id, betrag });
const wunsch = (spieler: string) => meldung("player_training_wish", spieler, {}, { playerId: spieler, category: "training" });

/** Karten mit den Meldungen, wie der echte Postfach-Bau sie aus dem Ereignisbuch macht. */
function karten(gs: GameState, weitere: GameInboxItem[] = [], merker?: Parameters<typeof dreiKartenFuer>[0]["merker"]) {
  const items = [...buildEreignisMeldungen({ saveId: "save", gameState: gs, teamId: "A-A", createdAt: "2026-12-26T00:00:00Z" }), ...weitere];
  return dreiKartenFuer({ gameState: gs, teamId: "A-A", items, merker })!;
}

const kurz = (liste: { bereich: string; schluessel: string }[]) => liste.map((k) => `${k.bereich} ${k.schluessel}`);

describe("drei-karten", () => {
  it("alter Spielstand ohne Kalender: null", () => {
    expect(dreiKartenFuer({ gameState: stand({ alt: true }), teamId: "A-A", items: [angebot("a1", 5)] })).toBeNull();
  });

  it("höchstens eine je Bereich, der Rest liegt still, in fester Reihenfolge", () => {
    const gs = stand({
      eintraege: [brief("S03"), brief("T05", { ebene: "team" }), brief("L13", { ebene: "liga", absender: "liga_zeitung" })],
      gutscheine: 1,
    });
    const ergebnis = karten(gs, [angebot("klein", 5), angebot("gross", 30), wunsch("p1"), wunsch("p2")]);
    expect(kurz(ergebnis.karten)).toEqual(["markt angebot:gross", "mannschaft ereignis:s1:4:A-A:S03", "verein ereignis:s1:4:A-A:L13"]);
    expect(kurz(ergebnis.still)).toEqual(["markt angebot:klein", "mannschaft ereignis:s1:4:A-A:T05", "mannschaft wunsch:A-A", "verein truhe:A-A"]);
    // Trainingswünsche stehen wie im Postfach zusammen.
    expect(ergebnis.still[2]!.itemIds).toEqual(["player_training_wish:p1", "player_training_wish:p2"]);
  });

  it("eine ablaufende Frist geht vor dem Rang", () => {
    const gs = stand({ spieltag: 5, eintraege: [brief("S03", { spieltag: 5 }), brief("T05", { ebene: "team", spieltag: 4 })] });
    const [karte] = karten(gs).karten;
    expect(karte).toMatchObject({ schluessel: "ereignis:s1:4:A-A:T05", verfaelltJetzt: true });
  });

  it("Pflicht, Berichte, Aufhaltendes und Routine sind keine Karten", () => {
    const gs = stand({
      eintraege: [brief("W09", { pflicht: true, art: "schlagzeile", ebene: "welt", absender: "liga_zeitung" }), brief("S10", { art: "bericht" })],
    });
    const ergebnis = karten(gs, [
      meldung("ausfall_pflicht", "v", {}, { severity: "critical", category: "warning" }),
      meldung("abschluss_bestaetigung", "ungelesen", {}, { severity: "critical" }),
      meldung("player_health_injury", "p", {}, { severity: "critical" }),
      meldung("lineup_drafts", "l", {}, { severity: "warning" }),
      meldung("ki_interesse", "i"),
      meldung("angebot_vorgang", "erledigt", { angebotId: "e" }, { status: "done" }),
      meldung("angebot_vorgang", "fremd", { angebotId: "f", team: "B-B" }, { teamId: "B-B" }),
    ]);
    expect(ergebnis.karten).toEqual([]);
    expect(ergebnis.still).toEqual([]);
  });

  it("nach der Antwort rückt in derselben Woche nichts nach, in der nächsten schon", () => {
    const gs = stand();
    const erst = karten(gs, [angebot("gross", 30), angebot("klein", 5)]);
    expect(kurz(erst.karten)).toEqual(["markt angebot:gross"]);
    // „gross“ ist beantwortet: der Platz bleibt leer, „klein“ liegt still.
    const danach = karten(gs, [angebot("klein", 5)], erst.merker);
    expect(danach.karten).toEqual([]);
    expect(kurz(danach.still)).toEqual(["markt angebot:klein"]);
    const naechsteWoche = karten(stand({ spieltag: 5 }), [angebot("klein", 5)], erst.merker);
    expect(kurz(naechsteWoche.karten)).toEqual(["markt angebot:klein"]);
  });

  it("ein freier Platz füllt sich auch später in der Woche, ein belegter behält seine Karte", () => {
    const gs = stand();
    const erst = karten(gs, [angebot("klein", 5)]);
    const spaeter = karten(gs, [angebot("klein", 5), angebot("gross", 30), wunsch("p1")], erst.merker);
    expect(kurz(spaeter.karten)).toEqual(["markt angebot:klein", "mannschaft wunsch:A-A"]);
  });

  it("ein beantworteter Trainingswunsch wird keine Karte mehr", () => {
    const gs = stand();
    const abgelehnt = wunsch("p1");
    gs.seasonState.inboxGelesen = { user_local: [antwortMarke(abgelehnt, "wunsch-ablehnen")!] };
    const ergebnis = karten(gs, [abgelehnt]);
    expect(ergebnis.karten).toEqual([]);
    expect(ergebnis.still).toEqual([]);
  });

  it("die offene Truhe geht vor, ohne Truhe und Gutschein keine Karte", () => {
    expect(karten(stand()).karten).toEqual([]);
    const liga = [brief("L13", { ebene: "liga", absender: "liga_zeitung" })];
    expect(karten(stand({ eintraege: liga, offeneKiste: true })).karten[0]).toMatchObject({ art: "truhe", itemIds: [] });
    expect(karten(stand({ eintraege: liga, gutscheine: 1 })).karten[0]).toMatchObject({ art: "brief" });
  });

  it("delegierte Bereiche und KI-Teams bekommen keine Karten dafür", () => {
    const meldungen = [angebot("a", 5), wunsch("p1")];
    const eintraege = [brief("S03")];
    const vollKi = stand({ eintraege, gutscheine: 1, settings: { delegation: { stufe: "voll_ki" } } });
    expect(karten(vollKi, meldungen).karten).toEqual([]);
    const halb = stand({ eintraege, gutscheine: 1, settings: { delegation: { stufe: "halbautomatik" } } });
    expect(kurz(karten(halb, meldungen).karten)).toEqual(["markt angebot:a"]);
    expect(karten(stand({ eintraege, settings: { controlMode: "ai" } }), meldungen).karten).toEqual([]);
  });

  it("die Karte trägt keine Antworten und keine Folgen", () => {
    const [karte] = karten(stand({ eintraege: [brief("S03")] })).karten;
    expect(Object.keys(karte!).sort()).toEqual(["art", "bereich", "itemIds", "playerId", "schluessel", "verfaelltJetzt"]);
  });
});
