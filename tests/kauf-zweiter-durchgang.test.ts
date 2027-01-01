/**
 * ZWEITER DURCHGANG im Fenster (FESTE VERKÄUFE #3040 + KADER_AM_WECHSEL #3034): ein voller Klub hat eine Einigung, die auf das Geld aus
 * einem festen Verkauf wartet, und einen Kauf, der auf einen Kaderplatz wartet. Geprüft werden Geld, Reihenfolge, Kadergrenze und dass
 * nichts doppelt gebucht wird. Echt sind `fuehreKaufVormerkungenAus` und `fuehreAngeboteAus`, gemockt nur die beiden Buchungen.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const HOECHSTKADER = 16;
const dienst = vi.hoisted(() => ({ gameState: null as any, buchungen: [] as string[] }));
const r2 = (wert: number) => Math.round(wert * 100) / 100;

vi.mock("@/lib/finance/vorstand-budgetfreigabe", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => {
  const geld = (teamId: string, delta: number) => {
    dienst.gameState = { ...dienst.gameState, teams: dienst.gameState.teams.map((t: any) => (t.teamId === teamId ? { ...t, cash: Math.round((t.cash + delta) * 100) / 100 } : t)) };
  };
  return {
    ...(await importOriginal<Record<string, unknown>>()),
    executeLocalTransfermarktSell: (params: { teamId: string; activePlayerId: string; vermittlerPreis: number }) => {
      const eintrag = dienst.gameState.rosters.find((r: any) => r.id === params.activePlayerId);
      if (!eintrag) return { activePlayerRemoved: false };
      dienst.gameState = { ...dienst.gameState, rosters: dienst.gameState.rosters.filter((r: any) => r !== eintrag) };
      geld(params.teamId, params.vermittlerPreis);
      dienst.buchungen.push(`verkauf ${params.teamId} ${eintrag.playerId}`);
      return { activePlayerRemoved: true, netProceeds: params.vermittlerPreis };
    },
    // Wie der echte Kauf: Kadergrenze und Kasse werden geprüft, Ablöse ist der zugesagte Preis (ohne Zusage 1,5 C).
    executeLocalTransfermarktBuy: (params: { teamId: string; playerId: string; zusage?: { abloese: number } }) => {
      const preis = params.zusage?.abloese ?? (params.playerId.startsWith("frei") ? 1.5 : 10);
      const kader = dienst.gameState.rosters.filter((r: any) => r.teamId === params.teamId);
      const cash = dienst.gameState.teams.find((t: any) => t.teamId === params.teamId).cash;
      if (dienst.gameState.rosters.some((r: any) => r.playerId === params.playerId)) return { activePlayerCreated: false, blockingReasons: ["player_not_available"] };
      if (kader.length >= 16) return { activePlayerCreated: false, blockingReasons: ["roster_max_reached"] };
      if (cash < preis) return { activePlayerCreated: false, blockingReasons: ["insufficient_cash"] };
      dienst.gameState = { ...dienst.gameState, rosters: [...dienst.gameState.rosters, { id: `neu-${params.playerId}`, playerId: params.playerId, teamId: params.teamId, contractLength: 3 }] };
      geld(params.teamId, -preis);
      dienst.buchungen.push(`kauf ${params.teamId} ${params.playerId}`);
      return { activePlayerCreated: true, purchasePrice: preis };
    },
  };
});

import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { fuehreKaufVormerkungenAus } from "@/lib/market/kauf-vormerkung";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = () => ({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] });
const ids = (praefix: string, n: number) => Array.from({ length: n }, (_, i) => `${praefix}${i + 1}`);
const zusage = (abloese: number) => ({ abloese, gehalt: 1, jahresGehaelter: [1], laufzeit: 1, form: "balanced", klausel: 0, handgeld: null });
const einigung = (playerId: string, abloese: number) => ({ id: `k-${playerId}`, teamId: "M1", playerId, seasonId: "season-2", zusage: zusage(abloese) });
const vormerkung = (playerId: string) => ({ id: `k-${playerId}`, teamId: "M1", playerId, seasonId: "season-2" });
const verkauf = (playerId: string, betrag: number) => ({
  id: `a-${playerId}`,
  seasonId: "season-2",
  anbieterart: "ki",
  kaeuferTeamId: "K1",
  verkaeuferTeamId: "M1",
  playerId,
  activePlayerId: `r-${playerId}`,
  betrag,
  reserviert: betrag,
  gestelltAm: MD[2],
  status: "angenommen",
});

/** M1 ist ohne Angabe voll (16) und hat 1 C; K1 kauft bei M1. Saisonmitte-Fenster nach Spieltag 10. */
function spielstand(angebote: unknown[], kaeufe: unknown[], m1 = { kader: HOECHSTKADER, cash: 1 }) {
  const kader = { M1: ids("m", m1.kader), K1: ids("z", 12) };
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: 11, matchdayIds: MD },
    matchdayState: { matchdayId: MD[10], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: 10 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      kaderRegel: { seasonId: "season-2", version: "plus2", minExtra: 2 },
      verhandlungRegel: stempel(),
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      mehrWechsel: stempel(),
      kaderAmWechsel: stempel(),
      // Dieser Test prueft die harte Kadergrenze; der Ueberhang im Fenster (`fensterUeberhang`) hat eigene Tests.
      fensterUeberhang: { seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }] },
      kaufZusage: stempel(),
      angebote,
      kaufVormerkungen: kaeufe,
    },
    rosters: Object.entries(kader).flatMap(([teamId, spieler]) => spieler.map((playerId) => ({ id: `r-${playerId}`, playerId, teamId, contractLength: 3 }))),
    teams: [
      { teamId: "M1", name: "Alpha", cash: m1.cash, humanControlled: true, kaderPlus: 2, kaderMinExtra: 2 },
      { teamId: "K1", name: "Beta", cash: 100, humanControlled: false, kaderPlus: 2, kaderMinExtra: 2 },
    ],
    players: [...kader.M1, ...kader.K1, "frei1", "frei2"].map((id) => ({ id, name: id, marketValue: 10 })),
    teamIdentities: [],
    transferHistory: [],
    logs: [],
  } as any;
}

const persistence = {
  getSaveById: () => ({ saveId: "s", status: "active", gameState: dienst.gameState }),
  saveSingleplayerState: (_id: string, neu: any) => {
    dienst.gameState = neu;
  },
} as never;

/** Dieselbe Reihenfolge wie im Spieltagsabschluss und beim Saisonwechsel (siehe unterster Test). */
function fensterLauf() {
  const erster = fuehreKaufVormerkungenAus({ saveId: "s", persistence, durchgang: "vor_angeboten", abgangFolgt: true });
  fuehreAngeboteAus({ saveId: "s", persistence, abschluss: false });
  fuehreAngeboteAus({ saveId: "s", persistence, abschluss: false, nurAusfuehren: true });
  const zweiter = fuehreKaufVormerkungenAus({ saveId: "s", persistence });
  return { erster, zweiter };
}

const kaderVon = (teamId: string) => dienst.gameState.rosters.filter((r: any) => r.teamId === teamId).map((r: any) => r.playerId);
const kasse = (teamId: string) => dienst.gameState.teams.find((t: any) => t.teamId === teamId).cash;

beforeEach(() => {
  dienst.buchungen = [];
});

describe("zweiter Durchgang: Einigung wartet auf Geld, Kauf wartet auf Platz", () => {
  it("zwei Verkäufe: beide Käufe kommen danach dran, die Einigung zuerst, Geld und Kader stimmen", () => {
    // Die Vormerkung steht in der Liste VOR der Einigung: die Einigung muss trotzdem zuerst drankommen.
    dienst.gameState = spielstand([verkauf("m1", 10), verkauf("m2", 2)], [vormerkung("frei2"), einigung("frei1", 9)]);
    const { erster, zweiter } = fensterLauf();

    expect(erster).toEqual([]);
    expect(zweiter.map((e) => [e.playerId, e.ergebnis])).toEqual([["frei1", "gekauft"], ["frei2", "gekauft"]]);
    expect(dienst.buchungen.filter((b) => b.includes(" M1 "))).toEqual(["verkauf M1 m1", "verkauf M1 m2", "kauf M1 frei1", "kauf M1 frei2"]);
    expect(kasse("M1")).toBe(r2(1 + 10 + 2 - 9 - 1.5));
    expect(kaderVon("M1")).toHaveLength(HOECHSTKADER);
    expect(kaderVon("K1")).toHaveLength(14);
    expect(dienst.gameState.seasonState.kaufVormerkungen).toEqual([]);
  });

  it("zwei Einigungen am vollen Kader: beide kommen im zweiten Durchgang, keine platzt", () => {
    dienst.gameState = spielstand([verkauf("m1", 10), verkauf("m2", 2)], [einigung("frei2", 1), einigung("frei1", 9)]);
    const { erster, zweiter } = fensterLauf();

    expect(erster).toEqual([]);
    expect(zweiter.map((e) => e.ergebnis)).toEqual(["gekauft", "gekauft"]);
    expect(kasse("M1")).toBe(3);
    expect(kaderVon("M1")).toHaveLength(HOECHSTKADER);
  });

  it("nur ein Platz wird frei: die Einigung bekommt ihn, die Vormerkung entfällt, nie 17 Spieler", () => {
    dienst.gameState = spielstand([verkauf("m1", 12)], [vormerkung("frei2"), einigung("frei1", 9)]);
    const { erster, zweiter } = fensterLauf();

    expect(erster).toEqual([]);
    expect(zweiter.map((e) => [e.playerId, e.ergebnis, e.grund])).toEqual([["frei1", "gekauft", undefined], ["frei2", "entfallen", "roster_max_reached"]]);
    expect(kaderVon("M1")).toHaveLength(HOECHSTKADER);
    expect(kaderVon("M1")).not.toContain("frei2");
    expect(kasse("M1")).toBe(4);
  });

  it("bei freiem Platz wartet die Einigung allein auf das Geld; der bezahlbare Kauf läuft vorher", () => {
    dienst.gameState = spielstand([verkauf("m1", 10)], [einigung("frei1", 9), vormerkung("frei2")], { kader: 14, cash: 2 });
    const { erster, zweiter } = fensterLauf();

    expect(erster.map((e) => [e.playerId, e.ergebnis])).toEqual([["frei2", "gekauft"]]);
    expect(zweiter.map((e) => [e.playerId, e.ergebnis])).toEqual([["frei1", "gekauft"]]);
    expect(dienst.buchungen.filter((b) => b.includes(" M1 "))).toEqual(["kauf M1 frei2", "verkauf M1 m1", "kauf M1 frei1"]);
    expect(kasse("M1")).toBe(r2(2 - 1.5 + 10 - 9));
    expect(kaderVon("M1")).toHaveLength(15);
  });

  it("ein weiterer Lauf bucht nichts ein zweites Mal", () => {
    dienst.gameState = spielstand([verkauf("m1", 10), verkauf("m2", 2)], [vormerkung("frei2"), einigung("frei1", 9)]);
    fensterLauf();
    const buchungen = [...dienst.buchungen];
    const stand = { kasse: kasse("M1"), kader: kaderVon("M1") };

    const { erster, zweiter } = fensterLauf();
    expect([...erster, ...zweiter]).toEqual([]);
    expect(dienst.buchungen).toEqual(buchungen);
    expect({ kasse: kasse("M1"), kader: kaderVon("M1") }).toEqual(stand);
  });

  it("Spieltagsabschluss und Saisonwechsel rufen die beiden Durchgänge in dieser Reihenfolge auf", () => {
    for (const datei of ["lib/season/matchday-progress-service.ts", "lib/season/season-transition-service.ts"]) {
      const text = readFileSync(path.join(process.cwd(), datei), "utf8");
      const erster = text.indexOf('durchgang: "vor_angeboten", abgangFolgt: true');
      const nachlauf = text.indexOf("nurAusfuehren: true", erster);
      const zweiter = text.indexOf("fuehreKaufVormerkungenAus({ saveId: save.saveId, persistence })", nachlauf);
      expect([erster > 0, nachlauf > erster, zweiter > nachlauf], datei).toEqual([true, true, true]);
    }
  });
});
