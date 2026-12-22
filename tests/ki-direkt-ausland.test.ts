/**
 * KI-KLUBS IM DIREKTHANDEL MIT DEM AUSLAND (Stempel `kiDirektAusland`, Doku `docs/regeln/ausland-direktkauf.md`, Abschnitt „KI-Klubs“).
 * Beide Richtungen ueber den echten Kauf- und Verkaufsweg: Geld und Spieler werden genau einmal gebucht.
 */
import { describe, expect, it, vi } from "vitest";

const speicher = vi.hoisted(() => ({ dienst: null as null | Record<string, (...a: unknown[]) => unknown> }));
vi.mock("@/lib/persistence/persistence-service", () => ({
  createPersistenceService: () => new Proxy({}, { get: (_ziel, name: string) => (...a: unknown[]) => speicher.dienst![name]!(...a) }),
}));
vi.mock("@/lib/market/transfer-mitte-fenster", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  istMittelFensterOffen: () => true,
}));
// Ob der Auslandsklub den Spieler brauchen kann, prueft `auslands-kern` selbst; hier geht es nur um die Buchung.
vi.mock("@/lib/schatten/auslands-kern", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  pruefeKauf: () => ({ ok: true, ersetzt: null }),
}));
vi.mock("@/lib/market/transfer-window-policy", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isTransferSellPhaseOpen: () => true,
}));

import { berechneKaeuferGebote } from "@/lib/ai/kaeufer-gebot";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { fuehreAngeboteAus, legeAngebotAn } from "@/lib/market/angebot-vorgang";
import { verkaufsWarnung } from "@/lib/market/ki-direkt-ausland";
import { legeKiAngebote } from "@/lib/market/ki-kaeufer-ablauf";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { beantworteAuslandsAngebot, vollziehAngenommene } from "@/lib/schatten/auslands-angebote";
import { auslandsBietRegeln } from "@/lib/schatten/auslands-regeln";
import { schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import { gehaltZiel } from "@/lib/schatten/schatten-kern";
import { gelaufenerGehaltsAnteil } from "@/lib/schatten/gehalt-anteil";
import type { AuslandsAngebotRecord } from "@/lib/schatten/schatten-typen";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenTeam, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

const klub = SCHATTEN_STAMM[0]!;
const neu = () => ({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" as const }], ursprung: "neu" as const });

/** Frisches Spiel: ein KI-Klub mit `eigene` guenstigen Spielern und viel Geld, ein Auslandsklub mit 16 starken. */
function spielstand(opt: { eigene?: number; mitRegel?: boolean; mensch?: boolean; amWechsel?: boolean } = {}) {
  const basis = createFreshSeasonOneGameState();
  const teamId = basis.teams.find((t) => istKiTeam(basis, t.teamId))!.teamId;
  const nachWert = [...basis.players].filter((p) => p.marketValue > 0).sort((a, b) => a.marketValue - b.marketValue || (a.id < b.id ? -1 : 1));
  const eigene = nachWert.slice(0, opt.eigene ?? 11);
  const fremde = nachWert.slice(-16);
  const schattenWelt = {
    teams: [{ id: klub.id, k: klub.kontinent, liga: 1, kasse: 1000, spieler: fremde.map((p) => ({ p: p.id, g: 1, e: 3 })) }],
  } as unknown as SchattenWeltDaten;
  const seasonState = {
    ...basis.seasonState,
    verhandlungRegel: neu(),
    transferMitte: neu(),
    transferWechsel: neu(),
    transferImmer: neu(),
    angebotVorgang: neu(),
    verhandlungGeduld: neu(),
    verhandlungSpielraum: neu(),
    verhandlungKlauseln: neu(),
    kiKaeufer: neu(),
    kiAngebote: neu(),
    kaeuferGebot: neu(),
    auslandDirektkauf: neu(),
    handgeldNurFrei: neu(),
    kiDirektAusland: opt.mitRegel === false ? undefined : neu(),
    // KADER_AM_WECHSEL (22.12.): ohne Angabe die alte Regel, damit die Faelle hier den heutigen Kader pruefen.
    kaderAmWechsel: { seasonId: "season-1", wechsel: [{ ab: null, format: opt.amWechsel ? ("neu" as const) : ("alt" as const) }] },
    kaderRegel: { seasonId: "season-1", version: "plus2" as const, startkasseGebucht: true, minExtra: 1 },
  };
  const gameState = {
    ...basis,
    scenarioMeta: { ...basis.scenarioMeta, gameMode: "battle" },
    schattenWelt,
    seasonState,
    teams: basis.teams.map((t) => (t.teamId === teamId ? { ...t, cash: 2000, humanControlled: opt.mensch === true } : t)),
    rosters: eigene.map((p, i) => ({ id: `r${i}`, teamId, playerId: p.id, contractLength: 3, salary: 0.5, currentValue: p.marketValue })),
  } as unknown as GameState;
  return { gameState, teamId, eigene, fremde };
}

let lauf = 0;
function inMemory(gameState: GameState): PersistenceService {
  const zeit = () => new Date(Date.UTC(2026, 11, 22, 0, 0, ++lauf)).toISOString();
  let save = { saveId: "s", name: "t", status: "active", createdAt: "2026-12-22T00:00:00.000Z", updatedAt: zeit(), gameState: structuredClone(gameState) } as PersistedSaveGame;
  const dienst = {
    bootstrapSingleplayerSave: () => ({ save, createdFromSeed: false }),
    getActiveSave: () => save,
    getSaveById: (id: string) => (id === "s" ? save : null),
    getSaveVersionMetadata: () => null,
    saveSingleplayerState: (_id: string, next: GameState) => {
      save = { ...save, updatedAt: zeit(), gameState: structuredClone(next) };
      return save;
    },
    listSaves: () => [],
  } as unknown as PersistenceService;
  speicher.dienst = dienst as unknown as typeof speicher.dienst;
  return dienst;
}

const kasse = (gs: GameState, teamId: string) => gs.teams.find((t) => t.teamId === teamId)!.cash;
const weltKlub = (gs: GameState) => gs.schattenWelt!.teams.find((t) => t.id === klub.id)!;
const beimUns = (gs: GameState, playerId: string) => gs.rosters.filter((r) => r.playerId === playerId);

describe("KI-Klub kauft beim Auslandsklub", () => {
  it("die Rechnung fuer unsere Liga sieht das Ausland nicht (es kommt danach dazu, statt zu ersetzen)", () => {
    const { gameState, teamId } = spielstand();
    expect(berechneKaeuferGebote(gameState, { teamIds: [teamId], verfuegbarkeit: false }).gebote.filter((g) => g.besitzerTeamId === klub.id)).toEqual([]);
  });

  it("Gebot, Angebot, Vollzug: Geld und Spieler genau einmal", () => {
    const { gameState, teamId } = spielstand();
    const gebote = berechneKaeuferGebote(gameState, { teamIds: [teamId], verfuegbarkeit: false, ausland: true }).gebote;
    const imAusland = gebote.filter((g) => g.besitzerTeamId === klub.id);
    expect(imAusland.length).toBeGreaterThan(0);

    const mitGeboten = { ...gameState, seasonState: { ...gameState.seasonState, kiGebote: { seasonId: "season-1", matchdayId: gameState.matchdayState.matchdayId, gebote: imAusland, verloren: 0 } } };
    const mitAngebot = legeKiAngebote(mitGeboten);
    const angebot = (mitAngebot.seasonState.angebote ?? [])[0]!;
    expect(angebot).toMatchObject({ kaeuferTeamId: teamId, verkaeuferTeamId: klub.id });
    expect(mitAngebot.teams.some((t) => t.teamId === klub.id)).toBe(false);

    const angenommen = {
      ...mitAngebot,
      seasonState: { ...mitAngebot.seasonState, angebote: [{ ...angebot, status: "angenommen" as const, sofort: null, raten: null }] },
    };
    const persistence = inMemory(angenommen);
    expect(fuehreAngeboteAus({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "ausgefuehrt" }]);
    const nachher = persistence.getSaveById("s")!.gameState;
    expect(kasse(gameState, teamId) - kasse(nachher, teamId)).toBeCloseTo(angebot.betrag, 1);
    expect(weltKlub(nachher).kasse - 1000).toBeCloseTo(angebot.betrag, 1);
    expect(weltKlub(nachher).spieler.some((v) => v.p === angebot.playerId)).toBe(false);
    expect(beimUns(nachher, angebot.playerId).map((r) => r.teamId)).toEqual([teamId]);
    expect(nachher.transferHistory.filter((h) => h.playerId === angebot.playerId)).toHaveLength(1);
    expect(nachher.rosters.some((r) => r.teamId === klub.id)).toBe(false);

    expect(fuehreAngeboteAus({ saveId: "s", persistence })).toEqual([]);
    expect(kasse(persistence.getSaveById("s")!.gameState, teamId)).toBeCloseTo(kasse(nachher, teamId), 2);
  });

  it("mit gekoppeltem Abgang (voller Kader): der Abgang geht wirklich, nie an den Auslandsklub", () => {
    const { gameState, teamId, eigene, fremde } = spielstand({ eigene: 14 });
    const stand = { ...gameState, seasonState: { ...gameState.seasonState, mehrWechsel: neu() } } as GameState;
    const angebotsStand = legeAngebotAn(stand, { kaeuferTeamId: teamId, playerId: fremde[0]!.id, betrag: 40 });
    if (!angebotsStand.ok) throw new Error(angebotsStand.grund);
    const abgang = eigene[0]!.id;
    const angebote = [{ ...angebotsStand.angebot, status: "angenommen" as const, tauschAbgangPlayerId: abgang, kiZahlung: 200 }];
    const persistence = inMemory({ ...angebotsStand.gameState, seasonState: { ...angebotsStand.gameState.seasonState, angebote } });
    expect(fuehreAngeboteAus({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "ausgefuehrt" }]);
    const nachher = persistence.getSaveById("s")!.gameState;
    expect(nachher.rosters.filter((r) => r.teamId === teamId)).toHaveLength(14);
    expect(beimUns(nachher, abgang).filter((r) => r.teamId === teamId)).toEqual([]);
    expect(weltKlub(nachher).spieler.some((v) => v.p === abgang)).toBe(false);
  });

  it("ohne Stempel bietet kein KI-Klub im Ausland", () => {
    const { gameState, teamId, fremde } = spielstand({ mitRegel: false });
    const gebote = berechneKaeuferGebote(gameState, { teamIds: [teamId], verfuegbarkeit: false, ausland: true }).gebote;
    expect(gebote.filter((g) => g.besitzerTeamId === klub.id)).toEqual([]);
    expect(fremde.length).toBeGreaterThan(0);
  });
});

function auslandsAngebot(gs: GameState, teamId: string, entscheidung: "mensch" | "ki") {
  const eintrag = gs.rosters.filter((r) => r.teamId === teamId).at(-1)!;
  const angebot = {
    id: "aa1",
    seasonId: gs.season.id,
    teamId,
    activePlayerId: eintrag.id,
    playerId: eintrag.playerId,
    kaeuferId: klub.id,
    kontinent: klub.kontinent,
    betrag: 30,
    vk: 24,
    mw: 20,
    restgehalt: 0,
    vertragsEnde: 4,
    status: "angenommen",
    entscheidung,
    erstelltSpieltag: 1,
  } as unknown as AuslandsAngebotRecord;
  return { angebot, gameState: { ...gs, seasonState: { ...gs.seasonState, auslandsAngebotListe: [angebot] } } };
}

describe("Auslandsklub kauft bei uns", () => {
  it("angenommenes Angebot: Geld und Spieler genau einmal", () => {
    const basis = spielstand({ eigene: 14 });
    const { angebot, gameState } = auslandsAngebot(basis.gameState, basis.teamId, "ki");
    const persistence = inMemory(gameState);
    expect(vollziehAngenommene({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "vollzogen" }]);
    const nachher = persistence.getSaveById("s")!.gameState;
    const erloes = nachher.seasonState.auslandsAngebotListe![0]!.erloes!;
    expect(erloes).toBeGreaterThan(0);
    expect(kasse(nachher, basis.teamId) - kasse(gameState, basis.teamId)).toBeCloseTo(erloes, 1);
    expect(weltKlub(gameState).kasse - weltKlub(nachher).kasse).toBeCloseTo(30, 1);
    expect(beimUns(nachher, angebot.playerId)).toEqual([]);
    expect(weltKlub(nachher).spieler.filter((v) => v.p === angebot.playerId)).toHaveLength(1);
    expect(nachher.transferHistory.filter((h) => h.playerId === angebot.playerId)).toHaveLength(1);

    expect(vollziehAngenommene({ saveId: "s", persistence })).toEqual([]);
    expect(kasse(persistence.getSaveById("s")!.gameState, basis.teamId)).toBeCloseTo(kasse(nachher, basis.teamId), 2);
  });

  it("ein KI-Klub am Mindestkader gibt niemanden ab", () => {
    const basis = spielstand({ eigene: 11 });
    const { gameState, angebot } = auslandsAngebot(basis.gameState, basis.teamId, "ki");
    const persistence = inMemory(gameState);
    expect(vollziehAngenommene({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "entfallen", grund: "kader_zu_klein" }]);
    expect(beimUns(persistence.getSaveById("s")!.gameState, angebot.playerId)).toHaveLength(1);
  });

  it("Kader am Wechsel: ein Platz darf offen sein, der zweite nicht", () => {
    for (const [eigene, ergebnis] of [[11, "vollzogen"], [10, "entfallen"]] as const) {
      const basis = spielstand({ eigene, amWechsel: true });
      const { gameState } = auslandsAngebot(basis.gameState, basis.teamId, "ki");
      expect(vollziehAngenommene({ saveId: "s", persistence: inMemory(gameState) })).toMatchObject([{ ergebnis }]);
    }
  });

  it("Kader am Wechsel: der Mensch liest die Frist zum Auffuellen", () => {
    const basis = spielstand({ eigene: 11, mensch: true, amWechsel: true });
    expect(verkaufsWarnung(basis.gameState, basis.teamId, basis.eigene[0]!.id)).toContain("nur noch 10 Spieler, Minimum sind 11");
  });

  it("verkauft der Mensch selbst, bleibt es erlaubt, mit Warnung", () => {
    const basis = spielstand({ eigene: 11, mensch: true });
    expect(verkaufsWarnung(basis.gameState, basis.teamId)).toBe("Danach hast du nur 10 Spieler, der Mindestkader ist 11.");
    const { gameState, angebot } = auslandsAngebot(basis.gameState, basis.teamId, "mensch");
    const persistence = inMemory(gameState);
    expect(vollziehAngenommene({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "vollzogen" }]);
    expect(beimUns(persistence.getSaveById("s")!.gameState, angebot.playerId)).toEqual([]);
  });

  it("ohne Stempel gibt es keine Warnung", () => {
    const { gameState, teamId } = spielstand({ eigene: 11, mensch: true, mitRegel: false });
    expect(verkaufsWarnung(gameState, teamId)).toBeNull();
    expect(legeAngebotAn(gameState, { kaeuferTeamId: teamId, playerId: "gibt-es-nicht", betrag: 1 }).ok).toBe(false);
  });
});

describe("Auslandsklubs unter sich", () => {
  it("kein Klub gibt ab, wenn er danach unter der Untergrenze laege (Mindestkader 12, Chris 22.12.)", () => {
    const mws = new Map<string, number>();
    const welt = (id: string, n: number, mw: number, kasse: number): SchattenTeam => ({
      id,
      k: "AUR",
      liga: 1,
      kasse,
      spieler: Array.from({ length: n }, (_, i) => {
        mws.set(`${id}-${i}`, mw);
        return { p: `${id}-${i}`, g: gehaltZiel(mw, "AUR"), e: 9 };
      }),
    });
    const teams = [...[1, 2, 3, 4].map((i) => welt(`AUR-1-0${i}`, 10, 10, 500)), ...[5, 6, 7, 8].map((i) => welt(`AUR-1-0${i}`, 13, 11, 20))];
    const stamm = teams.map((t) => ({ id: t.id, kontinent: t.k, ligaStufe: 1 as const, ruf: 50 }));
    const handel = (abgabeMindestKader?: number) =>
      schattenHandelsrunde({ welt: { version: 1, angelegtNach: 1, letzterAbschluss: 1, teams, verlauf: [] }, stamm, mwVon: (id) => mws.get(id), unserBestes6: 600, saison: 3, kennung: "3:mitte", seed: "t", abgabeMindestKader });
    const verkaeufer = (r: ReturnType<typeof handel>) => r.welt.teams.slice(4).map((t) => t.spieler.length);
    expect(Math.min(...verkaeufer(handel()))).toBe(12);
    expect(verkaeufer(handel(13))).toEqual([13, 13, 13, 13]);
  });
});

/** Saisonmitte mit Gehalt je Spieltag: die Haelfte der Spieltage ist gebucht. */
function halbzeit(gs: GameState): GameState {
  const spieltage = gs.season.matchdayIds;
  const matchdayResults = spieltage.slice(0, spieltage.length / 2).map((matchdayId) => ({ seasonId: gs.season.id, matchdayId, status: "preview_applied" }));
  return { ...gs, seasonState: { ...gs.seasonState, matchdayResults, finanzenJeSpieltag: { seasonId: "season-1", version: "v1" } } } as unknown as GameState;
}

describe("Gehalt beim Wechsel zur Saisonmitte", () => {
  it("Ausland zu uns: der Klub zahlt seinen gespielten Anteil noch selbst", () => {
    const { gameState, teamId, fremde } = spielstand();
    const stand = halbzeit(gameState);
    expect(gelaufenerGehaltsAnteil(stand)).toBeCloseTo(0.5, 5);
    const angebotsStand = legeAngebotAn(stand, { kaeuferTeamId: teamId, playerId: fremde[0]!.id, betrag: 40 });
    if (!angebotsStand.ok) throw new Error(angebotsStand.grund);
    const angebote = [{ ...angebotsStand.angebot, status: "angenommen" as const, sofort: null, raten: null }];
    const persistence = inMemory({ ...angebotsStand.gameState, seasonState: { ...angebotsStand.gameState.seasonState, angebote } });
    expect(fuehreAngeboteAus({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "ausgefuehrt" }]);
    expect(weltKlub(persistence.getSaveById("s")!.gameState).kasse - 1000).toBeCloseTo(40 - 1 * 0.5, 1);
  });

  it("uns ins Ausland: der Klub bekommt den schon von uns bezahlten Anteil zurueck", () => {
    const basis = spielstand({ eigene: 14 });
    const { angebot, gameState } = auslandsAngebot(halbzeit(basis.gameState), basis.teamId, "ki");
    const persistence = inMemory(gameState);
    expect(vollziehAngenommene({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "vollzogen" }]);
    const nachher = persistence.getSaveById("s")!.gameState;
    const gehaltDort = weltKlub(nachher).spieler.find((v) => v.p === angebot.playerId)!.g;
    expect(weltKlub(gameState).kasse - weltKlub(nachher).kasse).toBeCloseTo(30 - gehaltDort * 0.5, 1);
  });

  it("nach dem Saisonende gibt es nichts auszugleichen (der Abschluss der Auslandswelt ist schon gebucht)", () => {
    const stand = halbzeit(spielstand().gameState);
    expect(gelaufenerGehaltsAnteil({ ...stand, gamePhase: "transfer_sell_phase" })).toBe(0);
    expect(gelaufenerGehaltsAnteil({ ...stand, seasonState: { ...stand.seasonState, finanzenJeSpieltag: undefined } })).toBe(0);
  });
});

describe("mutige Auslandsklubs", () => {
  it("die Zahlen haengen am Stempel; der Mindestkader bleibt 11", () => {
    const mit = auslandsBietRegeln(spielstand().gameState);
    const ohne = auslandsBietRegeln(spielstand({ mitRegel: false }).gameState);
    expect(mit.welleMax).toBeGreaterThan(ohne.welleMax);
    expect(mit.verkaufLiga).toBe(Number.POSITIVE_INFINITY);
    expect(mit.kaderMinNachVerkauf).toBe(11);
    expect(ohne).toMatchObject({ kaderMinNachVerkauf: 12, nachlegenMax: 0, preisBodenMw: 0 });
  });

  it("sagt der Mensch ab, legt der Klub hoeher nach; nach zweimal ist Schluss", () => {
    const basis = spielstand({ eigene: 14, mensch: true });
    const { gameState } = auslandsAngebot(basis.gameState, basis.teamId, "mensch");
    const liste = [{ ...gameState.seasonState.auslandsAngebotListe![0]!, status: "offen" as const, entscheidung: undefined }];
    let stand = { ...gameState, seasonState: { ...gameState.seasonState, auslandsAngebotListe: liste } } as GameState;
    let id = "aa1";
    for (const erwartet of [34.5, 39.7]) {
      const antwort = beantworteAuslandsAngebot(stand, id, "ablehnen", basis.teamId);
      expect(antwort.angebot).toMatchObject({ status: "abgelehnt", nachgelegt: true });
      stand = antwort.gameState;
      const offen = stand.seasonState.auslandsAngebotListe!.find((a) => a.status === "offen")!;
      expect(offen.betrag).toBeCloseTo(erwartet, 1);
      id = offen.id;
    }
    const letzte = beantworteAuslandsAngebot(stand, id, "ablehnen", basis.teamId);
    expect(letzte.angebot?.nachgelegt).toBeUndefined();
    expect(letzte.gameState.seasonState.auslandsAngebotListe!.filter((a) => a.status === "offen")).toEqual([]);
  });

  it("ohne Stempel legt niemand nach", () => {
    const basis = spielstand({ eigene: 14, mensch: true, mitRegel: false });
    const { gameState } = auslandsAngebot(basis.gameState, basis.teamId, "mensch");
    const liste = [{ ...gameState.seasonState.auslandsAngebotListe![0]!, status: "offen" as const }];
    const stand = { ...gameState, seasonState: { ...gameState.seasonState, auslandsAngebotListe: liste } } as GameState;
    expect(beantworteAuslandsAngebot(stand, "aa1", "ablehnen", basis.teamId).gameState.seasonState.auslandsAngebotListe).toHaveLength(1);
  });
});
