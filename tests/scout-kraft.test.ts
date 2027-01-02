import { afterEach, describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { buildScoutFertigMeldungen } from "@/lib/foundation/inbox-scout-fertig";
import { istOffeneAusfallPflicht } from "@/lib/foundation/inbox-ausfall-pflicht";
import { scoutKraftAktivFuer, stempleScoutKraft, stempleScoutKraftNeuesSpiel } from "@/lib/resolve/scout-kraft";
import { fuehreScoutAuftraegeAus, legeScoutAuftragAn, scoutAuftragPlaetze, setzeScoutProfil } from "@/lib/scouting/scout-auftraege";
import {
  duellKontakt,
  oeffneScoutMappe,
  schreibeScoutEintraege,
  scoutKraftJeSpieltag,
  scoutKraftProzent,
  verblassen,
  verteileScoutKraft,
} from "@/lib/scouting/scout-kraft";
import { getPlayerScoutCertainty } from "@/lib/scouting/scouting-reveal-state";

const TEAM = "M-M";
const KI = "K-1";

function spieler(nr: number): Player {
  return {
    id: `p-${nr}`,
    name: `Spieler ${nr}`,
    rating: 40 + (nr % 40),
    marketValue: 10 + nr,
    salaryDemand: 2,
    className: "Krieger",
    race: "Mensch",
    alignment: "neutral",
    gender: "n/a",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 40 + (nr % 30), spe: 50, men: 50, soc: 50 },
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
  } as unknown as Player;
}

function spielstand(anzahl = 200, season = "season-1", spieltag = 1): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: season, name: "S", year: 1, currentMatchday: spieltag, matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`) },
    seasonState: { seasonId: season, schedule: [], standings: {}, scoutAuftragRegel: { seasonId: season, wechsel: [{ ab: null, format: "neu" }] } },
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [
      { teamId: TEAM, name: "Mayhem", shortCode: TEAM, budget: 100, cash: 50, identityId: TEAM, humanControlled: true, rosterLimit: 14 },
      { teamId: KI, name: "Konkurrenz", shortCode: KI, budget: 100, cash: 50, identityId: KI, humanControlled: false, rosterLimit: 14 },
    ],
    teamIdentities: [],
    players: Array.from({ length: anzahl }, (_, i) => spieler(i + 1)),
    rosters: [
      { teamId: TEAM, playerId: "p-1" },
      { teamId: KI, playerId: "p-2" },
    ],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    disciplines: [],
  } as unknown as GameState;
}

const neu = (gs: GameState = spielstand()) => stempleScoutKraftNeuesSpiel(gs);

afterEach(() => {
  delete process.env.OLY_SCOUT_KRAFT;
});

describe("Scout-Kraft: Stempel", () => {
  it("nur neue Spiele; ein laufender Spielstand bleibt alt", () => {
    expect(scoutKraftAktivFuer(neu())).toBe(true);
    expect(scoutKraftAktivFuer(stempleScoutKraft(spielstand()))).toBe(false);
  });

  it("Notbremse alt-sofort wirkt sofort, das Büro hat drei Plätze nur mit der Regel", () => {
    const gs = neu();
    expect(scoutAuftragPlaetze(gs, TEAM)).toBe(3);
    process.env.OLY_SCOUT_KRAFT = "alt-sofort";
    expect(scoutKraftAktivFuer(gs)).toBe(false);
  });
});

describe("Scout-Kraft: Punkte und Vergessen", () => {
  it("Punkte je Büro-Stufe", () => {
    expect([0, 1, 2, 3, 4, 5].map(scoutKraftJeSpieltag)).toEqual([500, 600, 750, 900, 1100, 1300]);
  });

  it("Feinheiten verblassen bis zur Hälfte, halbes Wissen bleibt", () => {
    expect(verblassen(100, 10)).toBe(100);
    expect(verblassen(100, 15)).toBe(90);
    expect(verblassen(100, 500, 20)).toBe(50);
    expect(verblassen(50, 500, 20)).toBe(50);
  });

  it("was unter der Hälfte liegt, verliert je Saisonpause 3 Punkte", () => {
    expect(verblassen(25, 19, 0)).toBe(25);
    expect(verblassen(25, 20, 1)).toBe(22);
    expect(verblassen(25, 200, 10)).toBe(0);
  });

  it("die Saisongrenze zählt, der erste Spieltag der Saison noch nicht", () => {
    const gs = neu(spielstand(200, "season-1", 20));
    const mappe = oeffneScoutMappe(gs, TEAM);
    mappe.gib("p-5", 25, 25);
    const gemerkt = schreibeScoutEintraege(gs, new Map([[TEAM, mappe.eintraege]]));
    expect(scoutKraftProzent(gemerkt, TEAM, "p-5")).toBe(25);
    const naechste = { ...gemerkt, season: { ...gemerkt.season, id: "season-2", currentMatchday: 1 } };
    expect(scoutKraftProzent(naechste, TEAM, "p-5")).toBe(22);
  });
});

describe("Scout-Kraft: Verteilen", () => {
  const kandidaten = Array.from({ length: 100 }, (_, i) => `p-${i + 3}`);

  it("weniger Profile gehen tiefer: ein Profil allein sieht wenige an und kennt sie ganz (Chris, 22.12.)", () => {
    const mappe = oeffneScoutMappe(neu(), TEAM);
    verteileScoutKraft({ mappe, punkte: 500, profile: [{ id: "a", anteil: 2, breite: 2 / 3, kandidaten }] });
    const stufen = kandidaten.map((id) => mappe.wissen(id));
    expect(stufen.filter((p) => p >= 25).length).toBe(5);
    expect(stufen.filter((p) => p >= 100).length).toBe(5);
  });

  it("Standard 60/20/20: 12 neu auf 25, 4 halb, 2 ganz bei 500 Punkten", () => {
    const mappe = oeffneScoutMappe(neu(), TEAM);
    verteileScoutKraft({ mappe, punkte: 500, profilAnzahl: 3, profile: [{ id: "a", anteil: 2, breite: 2 / 3, kandidaten }] });
    const stufen = kandidaten.map((id) => mappe.wissen(id));
    expect(stufen.filter((p) => p >= 100).length).toBe(2);
    expect(stufen.filter((p) => p >= 25).length).toBeGreaterThanOrEqual(12);
    expect(stufen.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(500 + 30 * kandidaten.length);
  });

  it("breit kennt mehr Spieler, tief kennt sie genauer", () => {
    const lauf = (breite: number) => {
      const mappe = oeffneScoutMappe(neu(), TEAM);
      verteileScoutKraft({ mappe, punkte: 500, profile: [{ id: "a", anteil: 2, breite, kandidaten }] });
      const eigene = [...mappe.eintraege.values()].map((e) => e.prozent);
      return { anzahl: eigene.length, hoechste: eigene.filter((p) => p === 100).length };
    };
    expect(lauf(1).anzahl).toBeGreaterThan(lauf(0).anzahl);
    expect(lauf(0).hoechste).toBeGreaterThan(lauf(1).hoechste);
  });

  it("nie mehr Punkte als vorhanden, und ein Duell bringt 15", () => {
    const mappe = oeffneScoutMappe(neu(), TEAM);
    const vorher = kandidaten.map((id) => mappe.wissen(id)).reduce((a, b) => a + b, 0);
    const { uebrig } = verteileScoutKraft({ mappe, punkte: 100, profile: [{ id: "a", anteil: 1, breite: 1, kandidaten }] });
    const nachher = kandidaten.map((id) => mappe.wissen(id)).reduce((a, b) => a + b, 0);
    expect(nachher - vorher + uebrig).toBeLessThanOrEqual(100);
    const stand = mappe.wissen("p-150");
    duellKontakt(mappe, "p-150", []);
    expect(mappe.wissen("p-150")).toBe(stand + 15);
  });
});

describe("Scout-Kraft: Spieltag", () => {
  it("Mensch und KI bekommen Wissen, einmal je Spieltag, ohne Gebühr", () => {
    let gs = neu();
    const angelegt = legeScoutAuftragAn(gs, TEAM, { bereich: { art: "offen" } });
    if (!angelegt.ok) throw new Error(angelegt.fehler);
    gs = angelegt.gameState;
    const nach = fuehreScoutAuftraegeAus(gs, { matchdayId: "md-1", jetzt: "2026-12-22T00:00:00.000Z" });
    for (const team of [TEAM, KI]) {
      const bekannt = nach.players.filter((p) => !nach.rosters.some((r) => r.teamId === team && r.playerId === p.id) && getPlayerScoutCertainty(nach, team, p.id) >= 25);
      expect(bekannt.length).toBeGreaterThan(5);
    }
    expect(nach.teams.map((t) => t.cash)).toEqual(gs.teams.map((t) => t.cash));
    expect(fuehreScoutAuftraegeAus(nach, { matchdayId: "md-1", jetzt: "2026-12-22T00:00:00.000Z" }).seasonState.scoutWissen).toEqual(nach.seasonState.scoutWissen);
  });
});

describe("Scout-Kraft: fertiges Suchprofil", () => {
  const lauf = (gs: GameState, nr: number) =>
    fuehreScoutAuftraegeAus({ ...gs, season: { ...gs.season, currentMatchday: nr } }, { matchdayId: `md-${nr}`, jetzt: "2026-12-22T00:00:00.000Z" });
  const meldungen = (gs: GameState, teamId = TEAM, controlMode = "manual") =>
    buildScoutFertigMeldungen({ saveId: "s", gameState: gs, team: gs.teams.find((t) => t.teamId === teamId)!, controlMode, createdAt: "x" });

  function mitProfil(anzahl: number, ziel: "halb" | "ganz") {
    const angelegt = legeScoutAuftragAn(neu(spielstand(anzahl)), TEAM, { bereich: { art: "offen" } });
    if (!angelegt.ok) throw new Error(angelegt.fehler);
    const gesetzt = setzeScoutProfil(angelegt.gameState, TEAM, angelegt.auftragId, { ziel });
    if (!gesetzt.ok) throw new Error(gesetzt.fehler);
    return { gs: gesetzt.gameState, id: angelegt.auftragId };
  }

  it("meldet sich (ohne „Weiter“ zu sperren), sobald alles Passende bis zum Ziel bekannt ist, und nur einmal", () => {
    const { gs } = mitProfil(6, "halb");
    const nach = lauf(gs, 1);
    const [meldung] = meldungen(nach);
    expect(meldung?.severity).toBe("warning");
    expect(istOffeneAusfallPflicht(meldung!)).toBe(false);
    const gelesen = { ...nach, seasonState: { ...nach.seasonState, inboxGelesen: { user_local: [meldung!.itemId] } } } as unknown as GameState;
    const spaeter = lauf(gelesen, 2);
    expect(Object.values(spaeter.seasonState.scoutWissen!.fertig![TEAM]!).map((e) => e.schluessel)).toEqual(["season-1:md-1"]);
  });

  it("geändertes Ziel darf sich neu melden; ein großes Feld ist noch nicht fertig", () => {
    const klein = mitProfil(6, "halb");
    const nach = lauf(klein.gs, 1);
    const neuesZiel = setzeScoutProfil(nach, TEAM, klein.id, { ziel: "ganz" });
    if (!neuesZiel.ok) throw new Error(neuesZiel.fehler);
    expect(meldungen(neuesZiel.gameState)).toEqual([]);
    expect(meldungen(lauf(neuesZiel.gameState, 2)).length).toBe(1);
    expect(meldungen(lauf(mitProfil(400, "halb").gs, 1))).toEqual([]);
  });

  it("KI-geführte Teams bekommen keine Meldung", () => {
    const nach = lauf(mitProfil(6, "halb").gs, 1);
    expect(meldungen(nach, TEAM, "ai")).toEqual([]);
    expect(nach.seasonState.scoutWissen?.fertig?.[KI]).toBeUndefined();
  });

  it("mit Ziel „halb“ geht das Profil nicht über 50 %", () => {
    const mappe = oeffneScoutMappe(neu(), TEAM);
    const kandidaten = ["p-3", "p-4"];
    verteileScoutKraft({ mappe, punkte: 500, profile: [{ id: "a", anteil: 1, breite: 2 / 3, ziel: 50, kandidaten }] });
    expect(kandidaten.map((id) => mappe.wissen(id))).toEqual([50, 50]);
  });
});
