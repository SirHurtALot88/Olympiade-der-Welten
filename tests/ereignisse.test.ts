import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, ereignisMoralPunkte, istOffen, mitEreignisBuch, offenePflichtBriefe } from "@/lib/ereignisse/buch";
import { buildEreignisMeldungen } from "@/lib/ereignisse/meldungen";
import { ereignisseNachSpieltag, halbserieVon, ziehEreignisse } from "@/lib/ereignisse/takt";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { isPrimaryInboxCandidate } from "@/lib/foundation/game-inbox-service";
import { haeltSpieltagAuf } from "@/lib/foundation/inbox-postfach";

const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
const TEAMS = ["mensch", "delegiert", "ki"];

function spielstand(): GameState {
  const spieler = TEAMS.flatMap((t) =>
    [1, 2, 3, 4].map((i) => ({ id: `${t}-p${i}`, name: `${t} Spieler ${i}`, rating: 50 + i, traitsPositive: [], traitsNegative: i === 1 ? ["Diva"] : [] })),
  );
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: TAGE },
    matchdayState: { matchdayId: TAGE[0] },
    teams: TEAMS.map((teamId) => ({ teamId, name: teamId, cash: 50, humanControlled: teamId !== "ki" })),
    players: spieler,
    rosters: spieler.map((p) => ({ teamId: p.id.split("-")[0], playerId: p.id, contractLength: 2 })),
    disciplines: [],
    schattenWelt: { teams: [{ id: "AUR-1-01", k: "AUR", kasse: 40 }, { id: "VES-1-01", k: "VES", kasse: 10 }] },
    playerMoraleState: spieler.map((p) => ({ playerId: p.id, teamId: p.id.split("-")[0], morale: 60 })),
    seasonState: {
      seasonId: "season-1",
      ereignisse: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      teamControlSettings: {
        mensch: { controlMode: "manual", ownerId: "user_local" },
        delegiert: { controlMode: "manual", ownerId: "ramona_local", delegation: { stufe: "halbautomatik" } },
        ki: { controlMode: "ai" },
      },
      matchdayResults: [],
      disciplineResults: [],
      lineupDrafts: [],
    },
  } as unknown as GameState;
}

const amTag = (gs: GameState, tag: number): GameState => ({ ...gs, matchdayState: { ...gs.matchdayState, matchdayId: TAGE[tag - 1]! } });
const vonTeam = (gs: GameState, teamId: string) => ereignisEintraege(gs).filter((e) => e.teamId === teamId);

/** Spielt die Saison durch; `antworte` beantwortet offene Briefe des Menschen sofort. */
function saison(antworte: boolean): { gs: GameState; maxOffen: number } {
  let gs = spielstand();
  let maxOffen = 0;
  for (let tag = 1; tag <= 20; tag += 1) {
    gs = ereignisseNachSpieltag(amTag(gs, tag), { saveId: "s", gewertet: tag, naechster: tag < 20 ? tag + 1 : null });
    if (tag < 20) gs = amTag(gs, tag + 1);
    maxOffen = Math.max(maxOffen, vonTeam(gs, "mensch").filter((e) => istOffen(e) && !e.pflicht).length);
    if (antworte) {
      for (const e of vonTeam(gs, "mensch").filter(istOffen)) {
        gs = beantworteEreignis(gs, { eintragId: e.id, optionId: e.standardOptionId!, von: "mensch", saveId: "s" }).gameState;
      }
    }
  }
  return { gs, maxOffen };
}

describe("Ereignisse: Takt", () => {
  it("Welt-Brief vor Spieltag 2: Pflicht beim Menschen, KI und delegierte sofort beantwortet", () => {
    const gs = amTag(ziehEreignisse(spielstand(), { saveId: "s", spieltag: 2 }), 2);
    expect(offenePflichtBriefe(gs, TEAMS).map((e) => e.teamId)).toEqual(["mensch"]);
    expect(vonTeam(gs, "delegiert")[0]!.antwort?.von).toBe("ki");
    expect(vonTeam(gs, "ki")[0]!.optionen).toBeUndefined();
  });

  it("die Gebiets-Meldung nennt die echten vollsten Kassen und schweigt ohne Auslands-Welt", () => {
    const mit = ziehEreignisse(amTag(spielstand(), 2), { saveId: "s", spieltag: 2 });
    expect(vonTeam(mit, "mensch").find((e) => e.katalogNr === "W04")?.titel).toBe("Aurelien hat die vollsten Kassen");
    const ohne = ziehEreignisse(amTag({ ...spielstand(), schattenWelt: undefined }, 2), { saveId: "s", spieltag: 2 });
    expect(ereignisEintraege(ohne).some((e) => e.ebene === "welt")).toBe(false);
  });

  it("Boersen-Brief nur zum Saisonstart mit dem echten Weltfaktor, nie mitten in der Saison", () => {
    const basis = spielstand();
    const gesunken: GameState = {
      ...basis,
      season: { ...basis.season, id: "season-2" },
      seasonState: {
        ...basis.seasonState,
        seasonId: "season-2",
        ereignisse: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
        seasonEconomyFactors: [{ seasonId: "season-2", horizonIndex: 0, factor: 1 }],
        ereignisBuch: { version: 1, eintraege: [], weltfaktorVorsaison: { seasonId: "season-2", factor: 1.2 } },
      },
    } as unknown as GameState;
    const boerse = (tag: number) => vonTeam(ziehEreignisse(amTag(gesunken, tag), { saveId: "s", spieltag: tag }), "mensch").some((e) => (e.teile ?? [e.katalogNr]).includes("W01"));
    expect(boerse(2)).toBe(true);
    expect(boerse(8)).toBe(false);
  });

  it("je Halbserie ein Spieler-, Team- und Liga-Brief fuer jedes Team, ein neuer je Spieltag, hoechstens zwei offen", () => {
    const { gs, maxOffen } = saison(false);
    for (const teamId of TEAMS) {
      const eigene = vonTeam(gs, teamId);
      expect(new Set(eigene.map((e) => e.spieltag)).size).toBe(eigene.length);
      for (const h of [1, 2]) {
        const plaetze = eigene.filter((e) => e.platz !== "welt" && halbserieVon(e.spieltag, 20) === h).map((e) => e.platz);
        expect(plaetze.sort()).toEqual(["liga", "spieler", "team"]);
      }
    }
    expect(maxOffen).toBeLessThanOrEqual(2);
  });

  it("die Liga-Lage kommt bei allen Klubs als dieselbe", () => {
    const { gs } = saison(true);
    const lagen = TEAMS.map((t) => vonTeam(gs, t).filter((e) => e.ebene === "liga").map((e) => e.katalogNr).sort());
    expect(lagen[1]).toEqual(lagen[0]);
    expect(lagen[2]).toEqual(lagen[0]);
  });

  it("Frist: nach zwei Spieltagen gilt die Standardantwort, Pflicht-Briefe laufen nie ab", () => {
    const { gs } = saison(false);
    const eigene = vonTeam(gs, "mensch");
    expect(eigene.filter((e) => e.pflicht).every((e) => !e.antwort)).toBe(true);
    const fertig = eigene.filter((e) => e.art === "brief" && e.spieltag <= 18);
    expect(fertig.length).toBeGreaterThan(0);
    expect(fertig.every((e) => e.antwort?.von === "frist" && e.antwort.optionId === e.standardOptionId)).toBe(true);
  });

  it("ohne Stempel passiert nichts (dieselbe Referenz)", () => {
    const gs = spielstand();
    delete (gs.seasonState as { ereignisse?: unknown }).ereignisse;
    expect(ereignisseNachSpieltag(gs, { saveId: "s", gewertet: 1, naechster: 2 })).toBe(gs);
  });
});

function brief(teil: Partial<EreignisEintrag>): EreignisEintrag {
  return {
    id: "b1", katalogNr: "T05", ebene: "team", absender: "kabine", art: "brief", pflicht: false, teamId: "mensch", seasonId: "season-1",
    spieltag: 5, matchdayId: TAGE[4]!, platz: "team", titel: "Feiern", standardOptionId: "nein", fristSpieltage: 2,
    optionen: [
      { id: "ja", label: "Feiern", detail: "", geste: "feiern", folgen: [{ art: "kasse", betrag: 0.3, an: "an die Stadt" }, { art: "moral", spielerIds: ["mensch-p1"], punkte: 4, wer: "Kader" }] },
      { id: "nein", label: "Nein", detail: "", folgen: [] },
    ],
    ...teil,
  };
}

const kasse = (gs: GameState) => gs.teams.find((t) => t.teamId === "mensch")!.cash;
const moral = (gs: GameState, id: string) => gs.playerMoraleState!.find((m) => m.playerId === id)!.morale;

describe("Ereignisse: Antworten", () => {
  it("bucht Geld und Moral genau einmal, auch im Kontoauszug", () => {
    const start = amTag(mitEreignisBuch(spielstand(), [brief({})]), 5);
    const eins = beantworteEreignis(start, { eintragId: "b1", optionId: "ja", von: "mensch", saveId: "s" });
    expect(eins.ok).toBe(true);
    const zwei = beantworteEreignis(eins.gameState, { eintragId: "b1", optionId: "ja", von: "mensch", saveId: "s" });
    expect(zwei.ok).toBe(false);
    expect(kasse(zwei.gameState)).toBeCloseTo(49.7);
    expect(moral(zwei.gameState, "mensch-p1")).toBe(64);
    expect(ereignisMoralPunkte(zwei.gameState, "mensch-p1")).toBe(4);
    const zeilen = buildKontoauszuege(zwei.gameState).get("mensch")!.zeilen.filter((z) => z.art === "ereignis");
    expect(zeilen.map((z) => z.betrag)).toEqual([-0.3]);
  });

  it("Gewoehnung: die zweite gleiche Geste wirkt halb, die dritte ein Viertel", () => {
    let gs = amTag(mitEreignisBuch(spielstand(), [brief({}), brief({ id: "b2" }), brief({ id: "b3" })]), 5);
    for (const id of ["b1", "b2", "b3"]) gs = beantworteEreignis(gs, { eintragId: id, optionId: "ja", von: "mensch", saveId: "s" }).gameState;
    expect(moral(gs, "mensch-p1")).toBe(60 + 4 + 2 + 1);
    expect(kasse(gs)).toBeCloseTo(49.1);
  });

  it("zu wenig Geld sperrt die bezahlte Antwort", () => {
    const arm = spielstand();
    arm.teams[0]!.cash = 0.1;
    const gs = amTag(mitEreignisBuch(arm, [brief({})]), 5);
    expect(beantworteEreignis(gs, { eintragId: "b1", optionId: "ja", von: "mensch", saveId: "s" }).ok).toBe(false);
    expect(beantworteEreignis(gs, { eintragId: "b1", optionId: "nein", von: "mensch", saveId: "s" }).ok).toBe(true);
  });

  it.each([
    ["gehalten", ["mensch-p2"], 3],
    ["gebrochen", [], -10],
  ])("Zusage %s", (status, aufgestellt, punkte) => {
    const zusage = brief({
      id: "z", optionen: [{ id: "ja", label: "Zusagen", detail: "", folgen: [{ art: "zusage", spielerId: "mensch-p2", wer: "P2", einsaetze: 2, spieltage: 3, gehalten: 3, gebrochen: -10 }] }],
    });
    let gs = amTag(mitEreignisBuch(spielstand(), [zusage]), 5);
    gs = beantworteEreignis(gs, { eintragId: "z", optionId: "ja", von: "mensch", saveId: "s" }).gameState;
    gs.seasonState.lineupDrafts = [5, 6, 7].map((t) => ({
      teamId: "mensch", seasonId: "season-1", matchdayId: TAGE[t - 1], entries: (aufgestellt as string[]).map((playerId) => ({ playerId, activePlayerId: playerId })),
    })) as never;
    for (let t = 5; t <= 7; t += 1) gs = ereignisseNachSpieltag(amTag(gs, t), { saveId: "s", gewertet: t, naechster: t + 1 });
    expect(ereignisEintraege(gs).find((e) => e.id === "z")!.zusage!.status).toBe(status);
    expect(moral(gs, "mensch-p2")).toBe(60 + (punkte as number));
  });
});

describe("Ereignisse: Postfach", () => {
  it("Pflicht-Brief ist kritisch und haelt auf, ein Brief mit Frist haelt „Weiter“ nie auf", () => {
    const gs = amTag(mitEreignisBuch(spielstand(), [brief({}), brief({ id: "w", pflicht: true, art: "schlagzeile", ebene: "welt", platz: "welt", fristSpieltage: null })]), 5);
    const items = buildEreignisMeldungen({ saveId: "s", gameState: gs, teamId: "mensch", createdAt: "2026-12-22T00:00:00Z" });
    const [normal, welt] = [items.find((i) => i.itemId === "ereignis:b1")!, items.find((i) => i.itemId === "ereignis:w")!];
    expect([welt.severity, haeltSpieltagAuf(welt), isPrimaryInboxCandidate(welt)]).toEqual(["critical", true, true]);
    expect([normal.severity, haeltSpieltagAuf(normal), isPrimaryInboxCandidate(normal)]).toEqual(["warning", false, false]);
  });
});
