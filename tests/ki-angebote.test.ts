/**
 * KI LEGT ANGEBOTE AN (V3, Stempel `kiAngebote`, Doku `docs/regeln/ki-angebote.md`): aus den Geboten der KI-Teams werden echte Angebote, die KI als Kaeufer
 * beantwortet die Gegenforderung selbst, ohne Stempel bleibt alles wie vorher.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  staat: null as null | { gameState: Record<string, unknown> },
  frei: 1000,
  preis: { ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null } as Record<string, unknown>,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({ verkaeuferPreis: () => dienst.preis }));
vi.mock("@/lib/ai/kaeufer-gebot", () => ({ kaeuferGebotAktiv: () => true }));
vi.mock("@/lib/ai/ai-market-slot-plan-service", () => ({ resolveSimulatedPlannerSpendableCash: () => dienst.frei }));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  executeLocalTransfermarktSell: (params: { activePlayerId: string }) => {
    const gs = dienst.staat!.gameState as { rosters: Array<{ id: string }> };
    dienst.staat!.gameState = { ...gs, rosters: gs.rosters.filter((r) => r.id !== params.activePlayerId) };
    return { activePlayerRemoved: true, netProceeds: 5 };
  },
  executeLocalTransfermarktBuy: (params: { teamId: string; playerId: string }) => {
    const gs = dienst.staat!.gameState as { rosters: Array<Record<string, unknown>> };
    dienst.staat!.gameState = { ...gs, rosters: [...gs.rosters, { id: `neu-${params.playerId}`, playerId: params.playerId, teamId: params.teamId, contractLength: 3 }] };
    return { activePlayerCreated: true, purchasePrice: 9 };
  },
}));

import { kiAngeboteAktiv, legeKiAngeboteAn, fuehreKiAngeboteAn } from "@/lib/ai/ki-angebote";
import { fuehreAngeboteAus, verwalteAngebote } from "@/lib/market/angebot-vorgang";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu", rest: Record<string, unknown> = {}) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ...rest });

type Gebot = Record<string, unknown>;
function gebot(rest: Gebot = {}): Gebot {
  return { teamId: "K1", playerId: "p1", besitzerTeamId: "V1", betrag: 12, richtpreis: 10, marktwert: 10, zahlungsbereitschaft: 14, wissensgrad: 0.5, zweitesGebot: null, mitbieter: 0, stufe: 5, disziplinId: null, stand: null, ...rest };
}

function spielstand(opt: { aktuell?: number; kiAngebote?: "neu" | "alt" | null; gebote?: Gebot[]; gebotMd?: string | null; angebote?: unknown[]; mensch?: string[] } = {}) {
  const aktuell = opt.aktuell ?? 11;
  const mensch = new Set(opt.mensch ?? []);
  const team = (teamId: string, cash: number) => ({ teamId, name: `Team ${teamId}`, cash, humanControlled: mensch.has(teamId) });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: aktuell - 1 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      verhandlungRegel: stempel(),
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      ...(opt.kiAngebote === null ? {} : { kiAngebote: stempel(opt.kiAngebote ?? "neu", { ursprung: "neu" }) }),
      kaufVormerkungen: [],
      angebote: opt.angebote ?? [],
      kiGebote: { seasonId: "season-2", matchdayId: opt.gebotMd === undefined ? MD[aktuell - 1] : opt.gebotMd, gebote: opt.gebote ?? [gebot()], verloren: 0 },
    },
    rosters: [
      { id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3 },
      { id: "r-p2", playerId: "p2", teamId: "V1", contractLength: 2 },
      { id: "r-p4", playerId: "p4", teamId: "K1", contractLength: 3 },
    ],
    teams: [team("K1", 100), team("V1", 50), team("M1", 80)],
    players: ["p1", "p2", "p4"].map((id) => ({ id, name: id, marketValue: 10 })),
    transferHistory: [],
    logs: [],
  } as never;
}

const liste = (gs: unknown) => (gs as { seasonState: { angebote: Array<Record<string, any>> } }).seasonState.angebote;

afterEach(() => {
  delete process.env.OLY_KI_ANGEBOTE;
  dienst.frei = 1000;
  dienst.preis = { ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null };
});

describe("KI legt Angebote aus ihren Geboten an", () => {
  it("legt je Gebot ein Angebot der KI an, mit Zahlungsbereitschaft und Reservierung", () => {
    const r = legeKiAngeboteAn(spielstand());
    expect(r.angelegt).toBe(1);
    expect(liste(r.gameState)[0]).toMatchObject({ anbieterart: "ki", kaeuferTeamId: "K1", verkaeuferTeamId: "V1", playerId: "p1", betrag: 12, zahlungsbereitschaft: 14, status: "offen", reserviert: 12 });
  });

  it("ohne Stempel (alt oder keine Marke) und bei Notbremse bleibt alles beim Alten", () => {
    for (const gs of [spielstand({ kiAngebote: "alt" }), spielstand({ kiAngebote: null })]) {
      expect(kiAngeboteAktiv(gs)).toBe(false);
      const r = legeKiAngeboteAn(gs);
      expect(r.angelegt).toBe(0);
      expect(r.gameState).toBe(gs);
    }
    process.env.OLY_KI_ANGEBOTE = "alt-sofort";
    expect(legeKiAngeboteAn(spielstand()).angelegt).toBe(0);
  });

  it("veraltete Gebote (anderer Abschluss) werden nie gebucht", () => {
    expect(legeKiAngeboteAn(spielstand({ gebotMd: MD[3] })).angelegt).toBe(0);
  });

  it("nicht zu haben wird uebersprungen, dasselbe Gebot wird nicht doppelt zum Angebot", () => {
    const r = legeKiAngeboteAn(spielstand({ gebote: [gebot({ verfuegbarkeit: "nicht-zu-haben" })] }));
    expect(r.angelegt).toBe(0);
    expect(r.ausgelassen.nicht_zu_haben).toBe(1);
    const zweimal = legeKiAngeboteAn(spielstand({ gebote: [gebot(), gebot()] }));
    expect(zweimal.angelegt).toBe(1);
    expect(zweimal.ausgelassen.schon_geboten).toBe(1);
  });

  it("die Liquiditaetsreserve der KI deckelt das Gebot; bleibt es unter dem Band des Verkaeufers, wird nichts angelegt", () => {
    dienst.frei = 11;
    const gedeckelt = legeKiAngeboteAn(spielstand());
    expect(liste(gedeckelt.gameState)[0]).toMatchObject({ betrag: 11, reserviert: 11 });
    dienst.frei = 5;
    const zuWenig = legeKiAngeboteAn(spielstand());
    expect(zuWenig.angelegt).toBe(0);
    expect(zuWenig.ausgelassen.kasse_reicht_nicht).toBe(1);
  });

  it("nur KI-Teams bieten (ein Menschen-Team als Bieter wird uebersprungen)", () => {
    const r = legeKiAngeboteAn(spielstand({ mensch: ["K1"] }));
    expect(r.angelegt).toBe(0);
    expect(r.ausgelassen.kein_ki_team).toBe(1);
  });
});

describe("KI als Kaeufer beantwortet die Gegenforderung", () => {
  const mitGegen = (gegen: number, extra: Record<string, unknown> = {}, kiAngebote: "neu" | "alt" = "neu") =>
    spielstand({
      kiAngebote,
      gebote: [],
      angebote: [
        { id: "a1", seasonId: "season-2", anbieterart: "ki", kaeuferTeamId: "K1", verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r-p1", betrag: 10, gestelltAm: MD[9], status: "gegenforderung", gegenBetrag: gegen, reserviert: 10, fristAbschluesse: 2, zahlungsbereitschaft: 14, ...extra },
      ],
    });

  it("nimmt an, solange die Gegenforderung nicht ueber der Zahlungsbereitschaft liegt", () => {
    const gs = verwalteAngebote(mitGegen(13), { abschluss: true });
    expect(liste(gs)[0]).toMatchObject({ status: "angenommen", betrag: 13, reserviert: 13 });
  });

  it("lehnt ab, wenn sie darueber liegt", () => {
    const gs = verwalteAngebote(mitGegen(15), { abschluss: true });
    expect(liste(gs)[0]).toMatchObject({ status: "abgelehnt", reserviert: 0 });
  });

  it("ohne Zahlungsbereitschaft (Angebot eines Menschen) oder ohne Stempel verfaellt sie wie vorher", () => {
    expect(liste(verwalteAngebote(mitGegen(13, { zahlungsbereitschaft: null }), { abschluss: true }))[0]).toMatchObject({ status: "verfallen", grund: "keine_antwort" });
    expect(liste(verwalteAngebote(mitGegen(13, {}, "alt"), { abschluss: true }))[0]).toMatchObject({ status: "verfallen", grund: "keine_antwort" });
  });
});

describe("Ganzer Weg im Abschluss: Gebot, Angebot, Antwort der Verkaeufer-KI, Wechsel von Team zu Team", () => {
  it("das Gebot ueber dem Richtpreis wird im offenen Fenster direkt von V1 zu K1 gebucht", () => {
    const staat = { gameState: spielstand() as unknown as Record<string, unknown> };
    dienst.staat = staat;
    const persistence = {
      getSaveById: () => ({ saveId: "s", status: "active", gameState: staat.gameState }),
      saveSingleplayerState: (_id: string, neu: Record<string, unknown>) => {
        staat.gameState = neu;
      },
    } as never;
    const angelegt = fuehreKiAngeboteAn({ saveId: "s", persistence });
    expect(angelegt?.angelegt).toBe(1);
    const ausfuehrungen = fuehreAngeboteAus({ saveId: "s", persistence, abschluss: true });
    expect(ausfuehrungen.map((e) => [e.ergebnis, e.preis])).toEqual([["ausgefuehrt", 12]]);
    const nachher = staat.gameState as unknown as { rosters: Array<{ teamId: string; playerId: string }> };
    expect(nachher.rosters.find((r) => r.playerId === "p1")!.teamId).toBe("K1");
    expect(liste(nachher)[0]).toMatchObject({ status: "ausgefuehrt", anbieterart: "ki" });
  });
});
