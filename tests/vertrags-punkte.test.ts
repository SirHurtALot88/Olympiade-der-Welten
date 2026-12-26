/**
 * ROLLE & KLAUSELN an jedem Verhandlungstisch (Stempel `vertragsPunkte`, `docs/regeln/vertrags-punkte.md`): Vorschau und Buchung gegen
 * einen Wegwerf-Spielstand. Alle vier Wege (Draft, Kauf, Verlaengerung, Vertragslose) muessen jeden Punkt der gemeinsamen Liste
 * anbieten, ausser was `VERTRAGS_WEGE` mit Grund ausnimmt.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { leseVertragsPunkteWahl, VERTRAGS_PUNKTE, VERTRAGS_WEGE, type VertragsPunkt, type VertragsPunkteWahl, type VertragsWeg } from "@/lib/contracts/vertrags-punkte";
import { draftKaufSchluessel } from "@/lib/draft/draft-vorrechnen-speicher";
import type { GameState } from "@/lib/data/olyDataTypes";
import { praemieJeEinsatz } from "@/lib/market/spieler-klauseln";
import type { PersistenceService } from "@/lib/persistence/types";
import type { TransfermarktBuyPreview } from "@/lib/market/transfermarkt-buy-service";

const DB = path.join(os.tmpdir(), `oly-vertrags-punkte-${process.pid}-${Date.now()}.sqlite`);
const NEU = (gs: GameState) => ({ seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" }) as never;

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let markt: typeof import("@/lib/market/transfermarkt-local-service");
let saveId = "";
let teamId = "";
const lade = (): GameState => persistence.getSaveById(saveId)!.gameState;

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  markt = await import("@/lib/market/transfermarkt-local-service");
  persistence = createPersistenceService();
  // Feste Kennung: an ihr hängt die Ziehung des Drafts. Mit einer zufälligen hatte der Schlüsselspieler ab und zu so wenig Moral, dass er nicht
  // für drei Saisons verlängern wollte (`morale_contract_length_limited`).
  const frisch = persistence.createFreshSeasonOneSave({ name: "vertrags-punkte", saveId: "vertrags-punkte-test" });
  saveId = frisch.saveId;
  teamId = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!.teamId;
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  settings[teamId] = { ...settings[teamId]!, controlMode: "manual", ownerId: "user_local" };
  const gs = frisch.gameState;
  persistence.saveSingleplayerState(saveId, {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      teamControlSettings: settings,
      draftLaufzeit: NEU(gs),
      draftVerhandlung: NEU(gs),
      verhandlungSpieler: NEU(gs),
      verhandlungSpielraum: NEU(gs),
      verhandlungKlauseln: NEU(gs),
      handgeldRegel: NEU(gs),
      handgeldAufschlag: NEU(gs),
      finanzenJeSpieltag: { seasonId: gs.season.id, version: "v1" } as never,
      marketingRegel: { seasonId: gs.season.id, regel: "an", version: "klausel-v2" } as never,
      // Wie Chris' schon angelegtes neues Spiel: noch ohne eigenen Stempel.
      vertragsPunkte: undefined,
    },
  });
  dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [teamId], regeln: { maxRunden: 3, maxPicksJeTeam: 3 } });
  dienst.laufeKiZuege({ persistence, saveId, maxPicks: 1000 });
}, 180_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  delete process.env.OLY_VERTRAGS_PUNKTE;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Rolle & Klauseln beim Draft-Pick", () => {
  it("der Draft-Tisch bietet jeden Punkt der gemeinsamen Liste", () => {
    const gs = lade();
    const tisch = vorschau(gs, vorschlag(gs), null, { handgeldAufschlag: 0.5 });
    const da: Record<VertragsPunkt, boolean> = {
      gehalt: tisch.offeredSalary != null,
      laufzeit: tisch.contractLength != null,
      vertragsform: tisch.contractShape != null,
      werbeklausel: tisch.klausel != null,
      handgeld: tisch.handgeldAufschlagMoeglich === true,
      rolle: tisch.vertragsPunkte?.rolle != null,
      ausstiegsklausel: tisch.vertragsPunkte?.ausstieg != null,
      einsatzpraemie: tisch.vertragsPunkte?.praemie != null,
    };
    pruefeWeg("draft", da);
    // Ohne abgebenden Verein verlangt niemand eine Ausstiegsklausel.
    expect(tisch.vertragsPunkte!.ausstieg!.gefordert).toBe(false);
  }, 120_000);

  it("die Zusagen verschieben seine Forderung: weniger Rolle kostet, Klausel und Prämie sparen", () => {
    const gs = lade();
    const id = vorschlag(gs);
    const basisSicht = vorschau(gs, id, null).vertragsPunkte!;
    const erwartet = basisSicht.rolle!.erwartet;
    const stufen = basisSicht.rolle!.optionen.map((o) => o.key);
    const tiefer = stufen[stufen.indexOf(erwartet) + 1];
    const ohne = vorschau(gs, id, { rolle: erwartet, ausstiegVielfaches: null, einsatzPraemie: false }).expectedSalary!;
    if (tiefer) expect(vorschau(gs, id, { rolle: tiefer, ausstiegVielfaches: null, einsatzPraemie: false }).expectedSalary!).toBeGreaterThan(ohne);
    expect(vorschau(gs, id, { rolle: erwartet, ausstiegVielfaches: basisSicht.ausstieg!.wunsch, einsatzPraemie: true }).expectedSalary!).toBeLessThan(ohne);
  }, 120_000);

  it("ein anderes Paket ist ein anderer Pick-Schlüssel (Vorrechnen)", () => {
    const gs = lade();
    const id = vorschlag(gs);
    const a = vorschau(gs, id, { rolle: "stamm", ausstiegVielfaches: null, einsatzPraemie: false });
    const b = vorschau(gs, id, { rolle: "stamm", ausstiegVielfaches: null, einsatzPraemie: true });
    expect(draftKaufSchluessel(a)).not.toBe(draftKaufSchluessel(b));
  }, 120_000);

  it("gebucht wird genau das Gezeigte: Rollenversprechen, Klausel und Prämie stehen im Spielstand", () => {
    const gs = lade();
    const id = vorschlag(gs);
    const wahl: VertragsPunkteWahl = { rolle: "schluessel", ausstiegVielfaches: 2, einsatzPraemie: true };
    const gezeigt = vorschau(gs, id, wahl);
    const angebot = Math.round(gezeigt.expectedSalary! * 1.3 * 100) / 100;
    const pick = dienst.bucheMenschPick({ persistence, saveId, teamId, playerId: id, contractLength: 3, verhandelt: { offeredSalary: angebot, vertragsPunkte: wahl } });
    const nach = lade();
    const eintrag = nach.rosters.find((r) => r.playerId === id && r.teamId === teamId)!;
    expect(eintrag.rollenVersprechen?.rolle).toBe("schluessel");
    expect(eintrag.ausstiegsKlausel?.betrag).toBeGreaterThan(0);
    const praemie = nach.seasonState.klauselVertraege?.find((v) => v.playerId === id && v.art === "einsatz_praemie");
    expect(praemie?.zahlerTeamId).toBe(teamId);
    expect(praemie?.einsaetze).toBe(10);
    expect(praemie?.betrag).toBeCloseTo(praemieJeEinsatz(eintrag.negotiatedAnnualSalary ?? pick.gehalt!), 2);
    expect(gezeigt.vertragsPunkte!.praemie!.jeEinsatz!).toBeGreaterThan(0);
  }, 120_000);

  it("ohne eigene Wahl gilt seine Forderung; die Wunschliste (ohne Verhandlung) verspricht nichts", () => {
    dienst.laufeKiZuege({ persistence, saveId, maxPicks: 1000 });
    const id = vorschlag(lade());
    const sicht = vorschau(lade(), id, null).vertragsPunkte!;
    expect(sicht.wahl.rolle).toBe(sicht.rolle!.erwartet);
    expect(sicht.wahl.ausstiegVielfaches).toBeNull();
    dienst.bucheMenschPick({ persistence, saveId, teamId, playerId: id });
    const eintrag = lade().rosters.find((r) => r.playerId === id && r.teamId === teamId)!;
    expect(eintrag.rollenVersprechen).toBeUndefined();
    expect(eintrag.ausstiegsKlausel).toBeUndefined();
  }, 120_000);

  it("mit Rückweg OLY_VERTRAGS_PUNKTE=alt gibt es die Punkte nicht", () => {
    process.env.OLY_VERTRAGS_PUNKTE = "alt";
    const gs = lade();
    expect(vorschau(gs, vorschlag(gs), null).vertragsPunkte ?? null).toBeNull();
    delete process.env.OLY_VERTRAGS_PUNKTE;
  }, 120_000);

  it("eine Eingabe vom Browser wird geprüft", () => {
    expect(leseVertragsPunkteWahl(undefined)).toBeUndefined();
    expect(leseVertragsPunkteWahl({ rolle: "kaiser", ausstiegVielfaches: 99, einsatzPraemie: "ja" })).toEqual({ rolle: null, ausstiegVielfaches: expect.any(Number), einsatzPraemie: false });
  });
});

/** Was an diesem Tisch fehlt, muss genau das sein, was `VERTRAGS_WEGE` mit Grund ausnimmt. */
function pruefeWeg(weg: VertragsWeg, da: Record<VertragsPunkt, boolean>) {
  expect(VERTRAGS_PUNKTE.filter((punkt) => !da[punkt]).sort(), weg).toEqual(Object.keys(VERTRAGS_WEGE[weg].ohne).sort());
}

/** Spielstand in die Zwischen-Saison-Lage bringen, in der gekauft und verlaengert werden darf; `aendere` passt ihn an. */
function stelleUm(aendere: (gs: GameState) => GameState): GameState {
  persistence.saveSingleplayerState(saveId, aendere(lade()));
  return lade();
}

function vorschau(gs: GameState, playerId: string, wahl: VertragsPunkteWahl | null, mehr: { handgeldAufschlag?: number } = {}): TransfermarktBuyPreview {
  return markt.previewLocalTransfermarktBuy({
    saveId,
    seasonId: gs.season.id,
    teamId,
    playerId,
    draftFestkonditionen: true,
    draftVerhandlung: true,
    transferSource: "manual_transfermarkt_buy",
    contractLength: 3,
    vertragsPunkte: wahl,
    ...mehr,
  });
}

/** Ein bezahlbarer Spieler aus der Mitte des Felds. */
function vorschlag(gs: GameState): string {
  const vergeben = new Set(gs.rosters.map((r) => r.playerId));
  const frei = gs.players.filter((p) => !vergeben.has(p.id) && (p.marketValue ?? 0) > 0).sort((a, b) => (a.marketValue ?? 0) - (b.marketValue ?? 0));
  return frei[Math.floor(frei.length / 4)]!.id;
}

describe("Einschätzung bei fast leerem Kader", () => {
  it("gemessen wird gegen den erwarteten vollen Kader: ein mittlerer Pick ist kein Star, ein sehr teurer schon", async () => {
    const { erwarteteRolleImDraft, draftErwarteterKader } = await import("@/lib/draft/draft-vertragspunkte");
    const gs = lade();
    const jePlatz = gs.teams.find((t) => t.teamId === teamId)!.cash! / 14;
    const vergeben = new Set(gs.rosters.map((r) => r.playerId));
    const spieler = gs.players.find((p) => !vergeben.has(p.id) && !p.traitsNegative?.length && !p.traitsPositive?.length)!;
    expect(["rotation", "ersatz", "stamm"]).toContain(erwarteteRolleImDraft(gs, teamId, spieler, jePlatz));
    expect(erwarteteRolleImDraft(gs, teamId, spieler, jePlatz * 4)).toBe("star");
    expect(erwarteteRolleImDraft(gs, teamId, spieler, jePlatz * 0.05)).toBe("reserve");
    expect(draftErwarteterKader(gs, teamId, spieler.id)).toHaveLength(14);
  }, 120_000);
});

describe("Dieselben Punkte an allen Tischen", () => {
  it("Verlängern: Ausgangslage sind die heutigen Zusagen, die neue Vereinbarung ersetzt sie (nie zwei)", async () => {
    const dienstVertrag = await import("@/lib/contracts/contract-renewal-service");
    const playerId = lade().rosters.find((r) => r.teamId === teamId && r.rollenVersprechen?.rolle === "schluessel")!.playerId;
    stelleUm((gs) => ({
      ...gs,
      gamePhase: "season_end_management" as never,
      rosters: gs.rosters.map((r) => (r.playerId === playerId ? { ...r, contractLength: 1, contractStatus: "renewal_pending" as never, joinedSeasonId: "season-0" } : r)),
    }));
    const zeige = (wahl: VertragsPunkteWahl | null) =>
      dienstVertrag.previewContractRenewalAction({ save: persistence.getSaveById(saveId)!, teamId, playerId, action: "renew", contractLength: 3, vertragsPunkte: wahl });
    const tisch = zeige(null);
    pruefeWeg("verlaengerung", {
      gehalt: tisch.negotiationPreview?.expectedSalary != null,
      laufzeit: tisch.negotiationPreview?.contractLength != null,
      vertragsform: tisch.negotiationPreview?.contractShape != null,
      werbeklausel: tisch.klausel != null,
      handgeld: false,
      rolle: tisch.vertragsPunkte?.rolle != null,
      ausstiegsklausel: tisch.vertragsPunkte?.ausstieg != null,
      einsatzpraemie: tisch.vertragsPunkte?.praemie != null,
    });
    const bisher = lade().rosters.find((r) => r.playerId === playerId)!;
    expect(tisch.vertragsPunkte!.wahl).toMatchObject({ rolle: "schluessel", einsatzPraemie: true });
    expect(tisch.vertragsPunkte!.wahl.ausstiegVielfaches).not.toBeNull();
    expect(bisher.ausstiegsKlausel).toBeTruthy();

    // Neue Vereinbarung: andere Rolle, keine Klausel, neue Prämie. Die alte Prämie ist erledigt.
    const wahl: VertragsPunkteWahl = { rolle: "stamm", ausstiegVielfaches: null, einsatzPraemie: true };
    const vorher = zeige(wahl);
    const angebot = Math.round(vorher.negotiationPreview!.expectedSalary! * 1.3 * 100) / 100;
    const gebot = dienstVertrag.previewContractRenewalAction({ save: persistence.getSaveById(saveId)!, teamId, playerId, action: "renew", contractLength: 3, offeredSalary: angebot, vertragsPunkte: wahl });
    const ergebnis = dienstVertrag.applyContractRenewalAction({
      save: persistence.getSaveById(saveId)!,
      teamId,
      playerId,
      action: "renew",
      contractLength: 3,
      offeredSalary: angebot,
      vertragsPunkte: wahl,
      confirmToken: gebot.confirmToken,
      persistence,
      source: "manual_contract_renewal",
    });
    expect(ergebnis.blockingReasons).toEqual([]);
    const nach = lade();
    const eintrag = nach.rosters.find((r) => r.playerId === playerId && r.teamId === teamId)!;
    expect(eintrag.rollenVersprechen?.rolle).toBe("stamm");
    expect(eintrag.ausstiegsKlausel ?? null).toBeNull();
    const praemien = (nach.seasonState.klauselVertraege ?? []).filter((v) => v.playerId === playerId && v.art === "einsatz_praemie");
    expect(praemien.filter((v) => !v.erledigt)).toHaveLength(1);
  }, 180_000);

  it("Verlängern ohne Tisch (KI, Schnellweg) lässt die Zusagen, wie sie sind", async () => {
    const dienstVertrag = await import("@/lib/contracts/contract-renewal-service");
    const playerId = lade().rosters.find((r) => r.teamId === teamId)!.playerId;
    const tisch = dienstVertrag.previewContractRenewalAction({ save: persistence.getSaveById(saveId)!, teamId, playerId, action: "renew", contractLength: 3 });
    expect(tisch.vertragsPunkte ?? null).toBeNull();
  }, 120_000);

  it("Vertragslose: alle Punkte, gebucht wird das Gezeigte", () => {
    const gs = lade();
    const id = vorschlag(gs);
    const tisch = (wahl: VertragsPunkteWahl | null, offeredSalary?: number) =>
      markt.previewLocalTransfermarktBuy({ saveId, seasonId: gs.season.id, teamId, playerId: id, transferSource: "manual_transfermarkt_buy", contractLength: 3, offeredSalary, vertragsPunkte: wahl });
    const offen = tisch(null);
    pruefeWeg("vertragslos", {
      gehalt: offen.offeredSalary != null || offen.expectedSalary != null,
      laufzeit: offen.contractLength != null,
      vertragsform: offen.contractShape != null,
      werbeklausel: offen.klausel != null,
      handgeld: offen.handgeldAufschlagMoeglich === true,
      rolle: offen.vertragsPunkte?.rolle != null,
      ausstiegsklausel: offen.vertragsPunkte?.ausstieg != null,
      einsatzpraemie: offen.vertragsPunkte?.praemie != null,
    });
    const wahl: VertragsPunkteWahl = { rolle: "stamm", ausstiegVielfaches: 1.8, einsatzPraemie: true };
    const angebot = Math.round(tisch(wahl).expectedSalary! * 1.3 * 100) / 100;
    const gekauft = markt.executeLocalTransfermarktBuy({ saveId, seasonId: gs.season.id, teamId, playerId: id, transferSource: "manual_transfermarkt_buy", contractLength: 3, offeredSalary: angebot, vertragsPunkte: wahl });
    expect(gekauft.blockingReasons).toEqual([]);
    const nach = lade();
    const eintrag = nach.rosters.find((r) => r.playerId === id && r.teamId === teamId)!;
    expect(eintrag.rollenVersprechen?.rolle).toBe("stamm");
    expect(eintrag.ausstiegsKlausel?.betrag).toBeGreaterThan(0);
    expect(nach.seasonState.klauselVertraege?.some((v) => v.playerId === id && v.art === "einsatz_praemie" && !v.erledigt)).toBe(true);
  }, 180_000);

  it("Kauf vom Klub: Rolle und Verlangtes im Gespräch, alles andere freiwillig", async () => {
    const gespraech = await import("@/lib/market/spieler-gespraech");
    const gs = lade();
    const fremd = gs.rosters.find((r) => r.teamId !== teamId)!;
    const angebot = { id: "angebot-weg", seasonId: gs.season.id, anbieterart: "mensch", kaeuferTeamId: teamId, verkaeuferTeamId: fremd.teamId, playerId: fremd.playerId, activePlayerId: fremd.id, betrag: 10, gestelltAm: gs.matchdayState.matchdayId, status: "angenommen", reserviert: 10, fristAbschluesse: 2 };
    stelleUm((stand) => ({
      ...stand,
      seasonState: {
        ...stand.seasonState,
        verhandlungRegel: NEU(stand),
        transferMitte: NEU(stand),
        transferWechsel: NEU(stand),
        transferImmer: NEU(stand),
        angebotVorgang: NEU(stand),
        verhandlungGeduld: NEU(stand),
        angebote: [angebot] as never,
      },
    }));
    const gelesen = gespraech.spielerGespraechLesen(lade(), saveId, teamId, "angebot-weg");
    if (!gelesen.ok) throw new Error(gelesen.grund);
    const g = gelesen.gespraech;
    pruefeWeg("kauf", {
      gehalt: g.wunsch.gehalt != null,
      laufzeit: g.wunsch.laufzeit != null,
      vertragsform: g.wunsch.form != null,
      werbeklausel: false,
      handgeld: false,
      rolle: g.rollen.length > 0,
      ausstiegsklausel: g.forderung?.art === "ausstieg" || g.freiwillig?.ausstieg != null,
      einsatzpraemie: g.forderung?.art === "praemie" || g.freiwillig?.praemie != null,
    });
  }, 180_000);
});
