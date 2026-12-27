/**
 * DIREKTKAUF BEIM AUSLANDSKLUB (Stempel `auslandDirektkauf`, Doku `docs/regeln/ausland-direktkauf.md`): echter Kaufweg und Angebots-Vorgang.
 * Geld: unsere Kasse minus Abloese, Klubkasse plus Abloese, ein Eintrag im Kontoauszug, keine zweite Buchung. Vertrag: beim Klub weg, bei uns neu.
 */
import { describe, expect, it, vi } from "vitest";

// Der Kaufweg holt sich den Speicherdienst selbst: hier liegt der Spielstand im Arbeitsspeicher.
const speicher = vi.hoisted(() => ({ dienst: null as null | Record<string, (...a: unknown[]) => unknown> }));
// Weiterreichen statt zurueckgeben: der Kaufweg darf sich den Dienst merken und sieht trotzdem den Stand des laufenden Tests.
vi.mock("@/lib/persistence/persistence-service", () => ({
  createPersistenceService: () => new Proxy({}, { get: (_ziel, name: string) => (...a: unknown[]) => speicher.dienst![name]!(...a) }),
}));

vi.mock("@/lib/market/transfer-mitte-fenster", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  istMittelFensterOffen: () => true,
}));

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { rosterMinFuer } from "@/lib/ai/organic-squad/types";
import { angebotPaketFuer, fuehreAngeboteAus, kiAntwortetFuer, legeAngebotAn, verwalteAngebote } from "@/lib/market/angebot-vorgang";
import { auslandVertragVon, mitVorgemerktenGesichert, sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";
import { executeLocalTransfermarktBuy, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { stempleAngebotVorgang } from "@/lib/resolve/angebot-vorgang";
import { stempleAuslandDirektkaufNeuesSpiel } from "@/lib/resolve/ausland-direktkauf";
import { stempleVorvertragNeuesSpiel, vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";
import { kaderMinPlusFuer } from "@/lib/resolve/kader-regel";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

const klub = SCHATTEN_STAMM[0]!;

/** Frisches Spiel mit einem Auslandsklub, der `kader` der guenstigsten freien Spieler unter Vertrag hat. */
function spielstand(kader = 14, mitRegel = true): { gameState: GameState; playerId: string; teamId: string } {
  const basis = createFreshSeasonOneGameState();
  // Neue Spiele tragen den Stempel schon; "ohne Regel" heisst: ein Spielstand ohne ihn.
  if (!mitRegel) delete basis.seasonState.auslandDirektkauf;
  const vergeben = new Set(basis.rosters.map((r) => r.playerId));
  const frei = basis.players.filter((p) => !vergeben.has(p.id) && p.marketValue >= 10).sort((a, b) => a.marketValue - b.marketValue).slice(0, kader);
  const team = [...basis.teams].sort((a, b) => b.cash - a.cash)[0]!;
  const schattenWelt = {
    teams: [{ id: klub.id, k: klub.kontinent, liga: 1, kasse: 100, spieler: frei.map((p) => ({ p: p.id, g: 1, e: 3 })) }],
  } as unknown as SchattenWeltDaten;
  let gameState: GameState = { ...basis, schattenWelt, teams: basis.teams.map((t) => (t.teamId === team.teamId ? { ...t, cash: 500, humanControlled: true } : t)) };
  gameState = stempleAngebotVorgang(gameState);
  if (mitRegel) gameState = stempleAuslandDirektkaufNeuesSpiel(gameState);
  return { gameState, playerId: frei[0]!.id, teamId: team.teamId };
}

let lauf = 0;
function inMemory(gameState: GameState): PersistenceService {
  // Der Marktzwischenspeicher haengt an Spielstand und Aenderungszeit: beide muessen wie im echten Speicher wechseln.
  const saveId = "s";
  const zeit = () => new Date(Date.UTC(2026, 11, 22, 0, 0, ++lauf)).toISOString();
  let save = { saveId, name: "t", status: "active", createdAt: "2026-12-22T00:00:00.000Z", updatedAt: zeit(), gameState: structuredClone(gameState) } as PersistedSaveGame;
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

/** Die Sicht darf nie im Spielstand landen. */
function keineSichtGespeichert(gs: GameState) {
  expect(gs.teams.some((t) => t.teamId === klub.id)).toBe(false);
  expect(gs.rosters.some((r) => r.teamId === klub.id)).toBe(false);
}

function angenommen(gameState: GameState, kaeuferTeamId: string, playerId: string, betrag: number) {
  const r = legeAngebotAn(gameState, { kaeuferTeamId, playerId, betrag });
  if (!r.ok) throw new Error(`Angebot abgelehnt: ${r.grund}`);
  const angebote = (r.gameState.seasonState.angebote ?? []).map((a) => ({ ...a, status: "angenommen" as const }));
  return { ...r.gameState, seasonState: { ...r.gameState.seasonState, angebote } };
}

describe("Direktkauf beim Auslandsklub: Kaufweg", () => {
  it("Abloese an die Klubkasse, Vertrag wechselt, eine Zeile im Kontoauszug, kein zweites Mal", () => {
    const { gameState, playerId, teamId } = spielstand();
    const persistence = inMemory(gameState);
    const kaufen = () =>
      executeLocalTransfermarktBuy({ saveId: "s", seasonId: gameState.season.id, teamId, playerId, purchasePriceOverride: 12, klubAbloese: true, auslandKlubId: klub.id });
    const erg = kaufen();
    expect(erg.blockingReasons ?? []).toEqual([]);
    expect(erg.transferCreated).toBe(true);
    const nachher = persistence.getSaveById("s")!.gameState;
    expect(kasse(gameState, teamId) - kasse(nachher, teamId)).toBeCloseTo(12, 2);
    expect(weltKlub(nachher).kasse).toBeCloseTo(112, 2);
    expect(weltKlub(nachher).spieler.some((v) => v.p === playerId)).toBe(false);
    expect(nachher.rosters.filter((r) => r.playerId === playerId).map((r) => r.teamId)).toEqual([teamId]);
    const verlauf = nachher.transferHistory.filter((h) => h.playerId === playerId);
    expect(verlauf).toHaveLength(1);
    expect(verlauf[0]).toMatchObject({ transferType: "buy", fromTeamId: klub.id, toTeamId: teamId });
    const zeilen = buildKontoauszuege(nachher).get(teamId)!.zeilen.filter((z) => z.text.includes(klub.name));
    expect(zeilen).toHaveLength(1);
    expect(zeilen[0]!.betrag).toBeCloseTo(-12, 2);
    expect(zeilen[0]!.text).toContain(`von ${klub.name}`);
    keineSichtGespeichert(nachher);

    expect(kaufen().transferCreated).toBe(false);
    const danach = persistence.getSaveById("s")!.gameState;
    expect(kasse(danach, teamId)).toBeCloseTo(kasse(nachher, teamId), 2);
    expect(weltKlub(danach).kasse).toBeCloseTo(112, 2);
  });

  it("ohne Stempel bleibt der Weg zu", () => {
    const { gameState, playerId, teamId } = spielstand(14, false);
    expect(legeAngebotAn(gameState, { kaeuferTeamId: teamId, playerId, betrag: 12 })).toMatchObject({ ok: false, grund: "spieler_nicht_im_kader" });
    inMemory(gameState);
    const erg = executeLocalTransfermarktBuy({ saveId: "s", seasonId: gameState.season.id, teamId, playerId, klubAbloese: true, auslandKlubId: klub.id });
    expect(erg.transferCreated).toBe(false);
  });
});

describe("Direktkauf beim Auslandsklub: Angebot und Fenster", () => {
  it("der Klub antwortet selbst", () => {
    const { gameState, playerId, teamId } = spielstand();
    const r = legeAngebotAn(gameState, { kaeuferTeamId: teamId, playerId, betrag: 12 });
    if (!r.ok) throw new Error(r.grund);
    expect(r.angebot.verkaeuferTeamId).toBe(klub.id);
    keineSichtGespeichert(r.gameState);
    const nach = verwalteAngebote(r.gameState, { abschluss: false, saveId: "s" });
    expect((nach.seasonState.angebote ?? [])[0]!.status).not.toBe("offen");
    keineSichtGespeichert(nach);
  });

  it("angenommenes Angebot wird im Fenster direkt vollzogen: nie vereinslos, Kassen beider Seiten, genau einmal", () => {
    const { gameState, playerId, teamId } = spielstand();
    const persistence = inMemory(angenommen(gameState, teamId, playerId, 12));
    expect(auslandVertragVon(persistence.getSaveById("s")!.gameState, playerId)?.klub.id).toBe(klub.id);
    expect(fuehreAngeboteAus({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "ausgefuehrt" }]);
    const nachher = persistence.getSaveById("s")!.gameState;
    expect(kasse(gameState, teamId) - kasse(nachher, teamId)).toBeCloseTo(12, 2);
    expect(weltKlub(nachher).kasse).toBeCloseTo(112, 2);
    expect(auslandVertragVon(nachher, playerId)).toBeNull();
    expect(nachher.rosters.filter((r) => r.playerId === playerId)).toHaveLength(1);
    keineSichtGespeichert(nachher);
    expect(fuehreAngeboteAus({ saveId: "s", persistence })).toEqual([]);
    expect(weltKlub(persistence.getSaveById("s")!.gameState).kasse).toBeCloseTo(112, 2);
  });

  it("Standardvertrag bucht die Laufzeit, die vorher gezeigt wurde", () => {
    let abweichend = 0;
    const roh = spielstand();
    // Ein Mensch, der seine Transfers selbst macht.
    const manuell = { [roh.teamId]: { teamId: roh.teamId, controlMode: "manual" as const } };
    const basis: ReturnType<typeof spielstand> = { ...roh, gameState: { ...roh.gameState, seasonState: { ...roh.gameState.seasonState, teamControlSettings: { ...roh.gameState.seasonState.teamControlSettings, ...manuell } } } as GameState };
    for (const { p: playerId } of basis.gameState.schattenWelt!.teams[0]!.spieler.slice(0, 8)) {
      const persistence = inMemory(angenommen(basis.gameState, basis.teamId, playerId, 12));
      const vorher = persistence.getSaveById("s")!.gameState;
      expect(kiAntwortetFuer(vorher, basis.teamId)).toBe(false);
      const paket = angebotPaketFuer(vorher, "s", basis.teamId, playerId, 12)!;
      const ohneWunsch = previewLocalTransfermarktBuy({ saveId: "s", seasonId: vorher.season.id, teamId: basis.teamId, playerId, klubAbloese: true, auslandKlubId: klub.id }).contractLength;
      if (ohneWunsch !== paket.laufzeit) abweichend += 1;
      expect(fuehreAngeboteAus({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "ausgefuehrt" }]);
      expect(persistence.getSaveById("s")!.gameState.rosters.find((r) => r.playerId === playerId)?.contractLength).toBe(paket.laufzeit);
    }
    // Sonst pruefte der Test nichts: bei mindestens einem weicht seine Wunschlaufzeit vom Vorschlag des Spiels ab.
    expect(abweichend).toBeGreaterThan(0);
  });

  it("im letzten Vertragsjahr bleibt das Gebot mit Ablöse offen, solange man ihn im Ausland nicht direkt ansprechen kann", () => {
    const { gameState, playerId, teamId } = spielstand();
    const letztesJahr = { ...gameState, schattenWelt: { ...gameState.schattenWelt!, teams: gameState.schattenWelt!.teams.map((t) => ({ ...t, spieler: t.spieler.map((v) => ({ ...v, e: 1 })) })) } };
    // Mit dem Vorvertrag-Stempel: fuer Auslandsklubs gilt die Vorvertrag-Sperre nicht.
    const mitVorvertrag = stempleVorvertragNeuesSpiel(letztesJahr);
    expect(vorvertragAktivFuer(mitVorvertrag)).toBe(true);
    expect(legeAngebotAn(mitVorvertrag, { kaeuferTeamId: teamId, playerId, betrag: 12 })).toMatchObject({ ok: true });
    expect(legeAngebotAn(letztesJahr, { kaeuferTeamId: teamId, playerId, betrag: 12 })).toMatchObject({ ok: true });
  });

  it("am Mindestkader gibt der Klub niemanden ab", () => {
    const min = rosterMinFuer(kaderMinPlusFuer(spielstand().gameState));
    const basis = spielstand(min);
    const { playerId, teamId } = basis;
    // Alte Regel: gefragt wird der heutige Kader.
    const gameState: GameState = { ...basis.gameState, seasonState: { ...basis.gameState.seasonState, kaderAmWechsel: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] } } };
    const persistence = inMemory(angenommen(gameState, teamId, playerId, 12));
    expect(fuehreAngeboteAus({ saveId: "s", persistence })).toMatchObject([{ ergebnis: "gescheitert", grund: "kader_am_minimum" }]);
    const nachher = persistence.getSaveById("s")!.gameState;
    expect(weltKlub(nachher).spieler).toHaveLength(min);
    expect(kasse(nachher, teamId)).toBeCloseTo(kasse(gameState, teamId), 2);
  });

  it("Kader am Wechsel: ein Platz darf bis zum Auffuellen offen sein, der zweite nicht", () => {
    const min = rosterMinFuer(kaderMinPlusFuer(spielstand().gameState));
    for (const [kader, ergebnis] of [[min, "ausgefuehrt"], [min - 1, "gescheitert"]] as const) {
      const { gameState, playerId, teamId } = spielstand(kader);
      const persistence = inMemory(angenommen(gameState, teamId, playerId, 12));
      expect(fuehreAngeboteAus({ saveId: "s", persistence })).toMatchObject([{ ergebnis }]);
    }
  });
});

describe("Einigung schuetzt bis zum Fenster", () => {
  const leereKlubs = (welt: SchattenWeltDaten): SchattenWeltDaten => ({ ...welt, teams: welt.teams.map((t) => ({ ...t, spieler: [] })) });

  it("die Auslandswelt kann den Spieler nicht entlassen oder verkaufen; am Saisonende zahlt der Klub sein Gehalt", () => {
    const { gameState, playerId, teamId } = spielstand();
    const mitEinigung = angenommen(gameState, teamId, playerId, 12);
    const welt = mitEinigung.schattenWelt!;
    const mitte = mitVorgemerktenGesichert(mitEinigung, welt, leereKlubs);
    expect(mitte.teams[0]!.spieler.map((v) => v.p)).toEqual([playerId]);
    expect(mitte.teams[0]!.kasse).toBe(100);
    const ende = mitVorgemerktenGesichert(mitEinigung, welt, leereKlubs, { saisonende: true });
    expect(ende.teams[0]!.kasse).toBeCloseTo(99, 2);
    expect(mitVorgemerktenGesichert(mitEinigung, welt, (w) => w)).toBe(welt);
    expect(mitVorgemerktenGesichert(gameState, welt, leereKlubs).teams[0]!.spieler).toHaveLength(0);
  });

  it("die Anzeige-Sicht zeigt den Klub als Verein des Spielers", () => {
    const { gameState, playerId } = spielstand();
    const sicht = sichtFuerSpieler(gameState, playerId);
    expect(sicht.rosters.find((r) => r.playerId === playerId)).toMatchObject({ teamId: klub.id, salary: 1 });
    expect(sicht.teams.find((t) => t.teamId === klub.id)?.name).toBe(klub.name);
  });
});
