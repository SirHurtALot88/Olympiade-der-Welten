/**
 * EIN HANDSCHLAG GILT (27.12., Fund aus dem Testspiel): ein Käufer mit EINEM freien Platz und zwei Geschäften in derselben Runde. Wer zugesagt
 * hat (oder als KI-Klub einem Menschen geboten hat), hält Platz und Geld, seine weiteren Geschäfte rechnen damit.
 */
import { describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  staat: null as null | { gameState: Record<string, unknown> },
  kaufGeht: true,
  kaeufe: [] as Array<Record<string, unknown>>,
  vorstandFrei: Infinity,
  preis: { ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null } as Record<string, unknown>,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  kaufRahmen: () => ({ gedeckelt: Number.isFinite(dienst.vorstandFrei), pflichtKader: 0, abloeseFrei: dienst.vorstandFrei, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: dienst.vorstandFrei, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({
  verkaeuferPreis: () => dienst.preis,
}));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  executeLocalTransfermarktSell: (params: { activePlayerId: string; teamId: string }) => {
    const gs = dienst.staat!.gameState as { rosters: Array<{ id: string }> };
    dienst.staat!.gameState = { ...gs, rosters: gs.rosters.filter((r) => r.id !== params.activePlayerId) };
    return { activePlayerRemoved: true, netProceeds: 5 };
  },
  executeLocalTransfermarktBuy: (params: { teamId: string; playerId: string }) => {
    dienst.kaeufe.push({ ...params });
    if (!dienst.kaufGeht) return { activePlayerCreated: false, blockingReasons: ["insufficient_cash"] };
    const gs = dienst.staat!.gameState as { rosters: Array<Record<string, unknown>> };
    dienst.staat!.gameState = { ...gs, rosters: [...gs.rosters, { id: `neu-${params.playerId}`, playerId: params.playerId, teamId: params.teamId, contractLength: 3 }] };
    return { activePlayerCreated: true, purchasePrice: 9 };
  },
}));

import { antworteAlsVerkaeufer, fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { imNachholFenster } from "@/lib/market/transfer-wechsel-fenster";
import { marktBewegungen } from "@/lib/foundation/saison-woche/markt-feed";
import { sichereHandschlaege, zusageHindernis } from "@/lib/market/handschlag-pruefung";
import { kaderMitZusagen, platzFuerNeuesGebot } from "@/lib/market/kauf-zusage";
import { buildZusageGeplatztMeldungen } from "@/lib/foundation/inbox-neue-meldungen";
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

/** M1 ist ein Mensch mit p4 und p5; K1 (KI) hat 13 von 14 Spielern, also genau einen freien Platz; V1 (KI) verkauft p1. */
function spielstand(angebote: unknown[], opt: { regel?: boolean; mensch?: string[]; cashK?: number } = {}): GameState {
  const mensch = new Set(opt.mensch ?? ["M1"]);
  const team = (teamId: string, cash: number) => ({ teamId, name: `Team ${teamId}`, cash, humanControlled: mensch.has(teamId) });
  const kader = Array.from({ length: 13 }, (_, i) => `k${i}`);
  const rosters = [
    ...kader.map((id) => ({ id: `r-${id}`, playerId: id, teamId: "K1", contractLength: 3, salary: 1 })),
    ...["p1", "p2", "p3"].map((id) => ({ id: `r-${id}`, playerId: id, teamId: "V1", contractLength: 3, salary: 1 })),
    ...["p4", "p5"].map((id) => ({ id: `r-${id}`, playerId: id, teamId: "M1", contractLength: 3, salary: 1 })),
  ];
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: 4, matchdayIds: MD },
    matchdayState: { matchdayId: MD[3], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: MD.slice(0, 3).map((matchdayId) => ({ seasonId: "season-2", matchdayId })),
      verhandlungRegel: stempel,
      transferMitte: stempel,
      transferWechsel: stempel,
      transferImmer: stempel,
      angebotVorgang: stempel,
      kaderAmWechsel: stempel,
      ...(opt.regel === false ? {} : { vermittlerBieter: stempel }),
      kaufVormerkungen: [],
      angebote,
    },
    rosters,
    teams: [team("M1", 100), team("K1", opt.cashK ?? 100), team("V1", 50)],
    teamIdentities: [],
    players: [...rosters.map((r) => ({ id: r.playerId, name: r.playerId, marketValue: 10 }))],
    transferHistory: [],
    logs: [],
  } as unknown as GameState;
}

const angebot = (id: string, kaeufer: string, verkaeufer: string, playerId: string, status = "offen", extra: Record<string, unknown> = {}) =>
  ({
    id,
    seasonId: "season-2",
    anbieterart: kaeufer === "M1" ? "mensch" : "ki",
    kaeuferTeamId: kaeufer,
    verkaeuferTeamId: verkaeufer,
    playerId,
    activePlayerId: `r-${playerId}`,
    betrag: 12,
    reserviert: 12,
    gestelltAm: MD[3],
    fristAbschluesse: 3,
    status,
    ...extra,
  }) as unknown as AngebotVorgangRecord;

const statusVon = (gs: GameState, id: string) => gs.seasonState.angebote!.find((a) => a.id === id)!.status;

describe("Ein Handschlag gilt: ein freier Platz, zwei Geschäfte", () => {
  it("das Gebot der KI an einen Menschen hält den Platz: kein zweites Gebot, kein Vertragsloser, keine zweite KI-Zusage", () => {
    const gs = spielstand([angebot("an-mensch", "K1", "M1", "p4")]);
    expect(platzFuerNeuesGebot(gs, "K1", "p1")).toBe(false);
    expect(kaderMitZusagen(gs, "K1", 13, "frei", false)).toBe(14);
    // Ohne den Stempel wie bisher.
    const alt = spielstand([angebot("an-mensch", "K1", "M1", "p4")], { regel: false });
    expect(platzFuerNeuesGebot(alt, "K1", "p1")).toBe(true);

    // Eine KI-KI-Einigung, die in derselben Runde entsteht, kommt nicht zustande.
    const nachher = spielstand([angebot("an-mensch", "K1", "M1", "p4"), angebot("ki-ki", "K1", "V1", "p1", "angenommen")]);
    const sicher = sichereHandschlaege(gs, nachher);
    expect(statusVon(sicher, "ki-ki")).toBe("gescheitert");
    expect(statusVon(sicher, "an-mensch")).toBe("offen");
  });

  it("der zugesagte Verkauf wird gebucht, auch wenn der Käufer in derselben Runde ein zweites Geschäft versucht", () => {
    let gs = spielstand([angebot("ki-ki", "K1", "V1", "p1", "offen"), angebot("an-mensch", "K1", "M1", "p4")]);
    const ja = antworteAlsVerkaeufer(gs, "M1", "an-mensch", { art: "annehmen" });
    expect(ja.ok).toBe(true);
    if (!ja.ok) return;
    gs = ja.gameState;
    gs = { ...gs, seasonState: { ...gs.seasonState, angebote: gs.seasonState.angebote!.map((a) => (a.id === "ki-ki" ? { ...a, status: "angenommen" as const } : a)) } };
    gs = sichereHandschlaege(spielstand([angebot("ki-ki", "K1", "V1", "p1"), ja.angebot]), gs);
    expect(statusVon(gs, "ki-ki")).toBe("gescheitert");

    dienst.staat = { gameState: gs as unknown as Record<string, unknown> };
    dienst.kaeufe.length = 0;
    const persistence = {
      getSaveById: () => ({ gameState: dienst.staat!.gameState as unknown as GameState, status: "active" }),
      saveSingleplayerState: (_id: string, neu: GameState) => { dienst.staat!.gameState = neu as unknown as Record<string, unknown>; },
    } as never;
    const ergebnisse = imNachholFenster(() => fuehreAngeboteAus({ saveId: "s", persistence, abschluss: false }));
    expect(ergebnisse).toEqual([expect.objectContaining({ angebotId: "an-mensch", ergebnis: "ausgefuehrt" })]);
  });

  it("zwei Verkäufe an denselben Käufer mit einem Platz: der zweite wird gar nicht erst zugesagt, mit Grund", () => {
    const gs = spielstand([angebot("eins", "K1", "M1", "p4"), angebot("zwei", "K1", "M1", "p5")]);
    const erste = antworteAlsVerkaeufer(gs, "M1", "eins", { art: "annehmen" });
    expect(erste.ok).toBe(true);
    if (!erste.ok) return;
    const zweite = antworteAlsVerkaeufer(erste.gameState, "M1", "zwei", { art: "annehmen" });
    expect(zweite).toEqual({ ok: false, grund: "kaeufer_kein_platz" });
  });

  it("zwischen KI-Klubs: von zwei Einigungen in derselben Runde kommt genau eine zustande", () => {
    const vorher = spielstand([angebot("a", "K1", "V1", "p1"), angebot("b", "K1", "V1", "p2")]);
    const nachher = spielstand([angebot("a", "K1", "V1", "p1", "angenommen"), angebot("b", "K1", "V1", "p2", "angenommen")]);
    const sicher = sichereHandschlaege(vorher, nachher);
    expect([statusVon(sicher, "a"), statusVon(sicher, "b")]).toEqual(["angenommen", "gescheitert"]);
  });

  it("Kauf durch einen Menschen: der Klub sagt nur einmal zu, was er halten kann, und es steht im Postfach", () => {
    const voll = { mensch: ["M1", "K1"] };
    const vorher = spielstand([angebot("a", "K1", "V1", "p1"), angebot("b", "K1", "V1", "p2")], voll);
    const nachher = spielstand([angebot("a", "K1", "V1", "p1", "angenommen"), angebot("b", "K1", "V1", "p2", "angenommen")], voll);
    const sicher = sichereHandschlaege(vorher, nachher);
    expect(statusVon(sicher, "b")).toBe("gescheitert");
    const post = buildZusageGeplatztMeldungen({ saveId: "s", gameState: sicher, team: sicher.teams.find((t) => t.teamId === "K1")!, roster: [], playerById: new Map(), controlMode: "manual", createdAt: "" });
    expect(post).toHaveLength(1);
    expect(post[0]).toMatchObject({ status: "open" });
    expect(post[0]!.description).toContain("kein Kaderplatz");
  });

  it("auch das Geld ist mit der Zusage gebunden", () => {
    // 15 C Kasse: die erste Ablöse (12 C) ist zugesagt, für die zweite reicht es nicht mehr. Platz wäre da.
    const gs = spielstand([angebot("a", "K1", "V1", "p1", "angenommen"), angebot("b", "K1", "M1", "p4", "offen", { tauschAbgangPlayerId: "k0" })], { cashK: 15 });
    expect(zusageHindernis(gs, gs.seasonState.angebote![1]!)).toBe("budget_reicht_nicht");
  });

  it("„Seit der letzten Runde“ nennt ein geplatztes eigenes Geschäft ganz oben mit Grund", () => {
    const gs = spielstand([angebot("a", "K1", "M1", "p4", "gescheitert", { grund: "kader_voll" })]);
    const mit = { ...gs, seasonState: { ...gs.seasonState, kiMarktRunden: { seasonId: "season-2", erledigt: ["runde1"], wechsel: {}, geplatzt: { runde1: ["a"] } } } } as GameState;
    const zeilen = marktBewegungen(mit, "M1", 2);
    expect(zeilen[0]).toMatchObject({ art: "geplatzt", mein: true, folge: "Beim Käufer ist kein Kaderplatz frei." });
    expect(zeilen[0]!.text).toContain("p4");
  });
});
