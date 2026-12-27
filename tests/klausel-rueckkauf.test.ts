/**
 * RÜCKKAUFRECHT (Stempel `klauselRueckkauf`, Doku `docs/regeln/klausel-rueckkauf.md`): Wert am Tisch, KI verlangt es selbst, Buchung als
 * Klausel-Vertrag, Ziehen nur in Postseason Woche 2, nur wenn er mehr wert ist als der Preis.
 */
import { describe, expect, it, vi } from "vitest";

const kalender = vi.hoisted(() => ({ woche: { art: "postseason", imBlock: 2 } }));
vi.mock("@/lib/season/saison-kalender", async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), kalenderFuer: () => ({ aktuell: kalender.woche }) }));

const dienst = vi.hoisted(() => ({ preis: { ok: true, richtpreis: 20, marktwert: 18, richtpreisNormal: 20, sicht: null } as Record<string, unknown> }));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), kaufAntwortDesSpielers: () => ({ acceptanceScore: 100, verdict: "accept" }) }));
vi.mock("@/lib/market/angebot-preis", () => ({ verkaeuferPreis: () => dienst.preis }));
vi.mock("@/lib/finance/vorstand-budgetfreigabe", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));

import { TISCH, tischBetrag, tischNeinFolge, tischPaketWert, tischPreis, type TischPaket, type TischWerte } from "@/lib/market/angebots-tisch";
import { tischAnsicht as ansichtMit, tischLage, tischZug as zugMit, type WechselWille } from "@/lib/market/angebots-tisch-zug";
import { bucheKlauseln, registriereGehaltZuschuss } from "@/lib/finance/klauseln-buchung";

const willig: WechselWille = () => null;
const tischAnsicht = (gs: Parameters<typeof ansichtMit>[0], team: string, ziel: Parameters<typeof ansichtMit>[2], will: WechselWille = willig) => ansichtMit(gs, team, ziel, will);
const tischZug = (gs: Parameters<typeof zugMit>[0], team: string, ziel: Parameters<typeof zugMit>[2], zug: Parameters<typeof zugMit>[3], will: WechselWille = willig) => zugMit(gs, team, ziel, zug, will);

const MD = Array.from({ length: 20 }, (_, i) => `season-2-md-${i + 1}`);
const stempel = () => ({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });

function spielstand(opt: { tisch?: boolean; angebote?: unknown[]; cashK?: number; cashM?: number } = {}) {
  const aktuell = 4;
  const team = (teamId: string, cash: number, mensch = false) => ({ teamId, name: `Team ${teamId}`, shortCode: teamId, cash, humanControlled: mensch });
  const spieler = ["p1", "p2", "k1", "k2", "k3", "m1", "m2", "k4", "k5"].map((id, i) => ({ id, name: id.toUpperCase(), marketValue: 18 - i, className: "Sprinter" }));
  const platz = (playerId: string, teamId: string, contractLength = 3) => ({ id: `r-${playerId}`, playerId, teamId, contractLength, salary: 4 });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: MD.slice(0, aktuell - 1).map((matchdayId) => ({ seasonId: "season-2", matchdayId })),
      verhandlungRegel: stempel(),
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      verhandlungGeduld: stempel(),
      verhandlungSpielraum: stempel(),
      verhandlungKlauseln: stempel(),
      klauselRueckkauf: stempel(),
      klauselVertraege: [],
      abloeseRaten: stempel(),
      finanzenJeSpieltag: { seasonId: "season-2", version: "v1" },
      ...(opt.tisch === false ? {} : { angebotsTisch: stempel() }),
      kaufVormerkungen: [],
      angebote: opt.angebote ?? [],
    },
    rosters: [platz("p1", "V1"), platz("p2", "M1"), platz("k1", "K1"), platz("k2", "K1", 1), platz("k3", "K1"), platz("k4", "K1"), platz("k5", "K1"), platz("m1", "M1"), platz("m2", "M1")],
    teams: [team("M1", opt.cashM ?? 200, true), team("K1", opt.cashK ?? 200), team("V1", 80)],
    players: spieler,
    teamIdentities: [],
    transferHistory: [],
    logs: [],
  } as never;
}

/** Ein KI-Angebot an mich (M1) für meinen Spieler p2: bietet 10, zahlt bis 16. */
const kiAngebot = (extra: Record<string, unknown> = {}) => ({
  id: "angebot-season-2-K1-p2-1",
  seasonId: "season-2",
  anbieterart: "ki",
  kaeuferTeamId: "K1",
  verkaeuferTeamId: "M1",
  playerId: "p2",
  activePlayerId: "r-p2",
  betrag: 10,
  kiZahlung: 16,
  gestelltAm: MD[3],
  status: "offen",
  reserviert: 10,
  fristAbschluesse: 2,
  ...extra,
});

const paket = (abloese: number, extra: Partial<TischPaket> = {}): TischPaket => ({ abloese, raten: 0, weiterverkauf: 0, bonus: 0, zuschuss: false, tausch: null, ...extra });
const angebote = (gs: unknown) => (gs as { seasonState: { angebote: Array<Record<string, any>> } }).seasonState.angebote;
const ziel = { angebotId: "angebot-season-2-K1-p2-1" };

import { klauselnBegrenzen } from "@/lib/market/klauseln";
import { rueckkaufAnteil, rueckkaufPreis } from "@/lib/market/rueckkauf";
import { kiZiehtRueckkaeufe, loeseRueckkaufEin, rueckkaufKarten, zieheRueckkauf } from "@/lib/market/rueckkauf-vertrag";
import { registriereKlauselVertraege } from "@/lib/finance/klauseln-buchung";

const recht = { faktor: 1.25, sommer: 2 as const };
/** M1 hat k1 (MW 16) mit Rückkaufrecht an K1 verkauft, Preis 10. */
const mitRecht = (gs = spielstand(), kaeufer = "K1", verkaeufer = "M1", playerId = "k1", preis = 10) =>
  registriereKlauselVertraege(gs, { id: "a1", playerId, kaeuferTeamId: kaeufer, verkaeuferTeamId: verkaeufer, klauseln: { rueckkauf: recht } }, preis);
const vertraege = (gs: unknown) => (gs as { seasonState: { klauselVertraege: Array<Record<string, any>> } }).seasonState.klauselVertraege;

describe("Rückkaufrecht: Form und Wert", () => {
  it("nur mit Erlaubnis, Preis 125 bis 175 % in 5er-Schritten", () => {
    expect(klauselnBegrenzen({ rueckkauf: recht }, 20)).toBeNull();
    expect(klauselnBegrenzen({ rueckkauf: { faktor: 1, sommer: 1 } }, 20, false, true)).toEqual({ rueckkauf: { faktor: 1.25, sommer: 1 } });
    expect(klauselnBegrenzen({ rueckkauf: { faktor: 3, sommer: 2 } }, 20, false, true)).toEqual({ rueckkauf: { faktor: 1.75, sommer: 2 } });
  });

  it("5 bis 12 % Nachlass, weniger bei einem Sommer und höherem Preis; nie eine Geldmaschine", () => {
    expect(rueckkaufAnteil(0, recht)).toBeCloseTo(0.05);
    expect(rueckkaufAnteil(1, recht)).toBeCloseTo(0.12);
    expect(rueckkaufAnteil(1, { faktor: 1.25, sommer: 1 })).toBeLessThan(0.12);
    expect(rueckkaufAnteil(1, { faktor: 1.75, sommer: 2 })).toBeCloseTo(0.06);
    expect(rueckkaufPreis(10, recht)).toBe(12.5);
  });
});

describe("Rückkaufrecht: Vertrag und Ziehen", () => {
  it("wird als Klausel-Vertrag gebucht und zahlt selbst nichts", () => {
    const gs = mitRecht();
    expect(vertraege(gs)[0]).toMatchObject({ art: "rueckkauf", zahlerTeamId: "K1", empfaengerTeamId: "M1", betrag: 12.5, bisSaisonNr: 3 });
    expect(bucheKlauseln(gs, MD[3]!)).toBe(gs);
  });

  it("verfällt, wenn er den neuen Klub verlässt", () => {
    const gs = mitRecht() as any;
    const weg = { ...gs, rosters: gs.rosters.filter((r: any) => r.playerId !== "k1") };
    expect(vertraege(bucheKlauseln(weg, MD[3]!))[0]!.erledigt).toBe(true);
  });

  it("Karte nur in Postseason Woche 2 und nur, wenn er mehr wert ist als der Preis", () => {
    expect(rueckkaufKarten(mitRecht(), "s", "M1")).toHaveLength(1);
    expect(rueckkaufKarten(mitRecht(spielstand(), "K1", "M1", "k1", 20), "s", "M1")).toHaveLength(0);
    kalender.woche = { art: "postseason", imBlock: 3 };
    expect(rueckkaufKarten(mitRecht(), "s", "M1")).toHaveLength(0);
    kalender.woche = { art: "postseason", imBlock: 2 };
  });

  it("Ziehen: fertig zugesagt zum festen Preis, einmal, andere Gebote fallen weg; danach verbraucht", () => {
    const gs = mitRecht(spielstand({ angebote: [kiAngebot({ id: "x", playerId: "k1", kaeuferTeamId: "V1", verkaeuferTeamId: "K1" })] }));
    const r = zieheRueckkauf(gs, "s", "M1", "klausel:a1:rueckkauf");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.angebot).toMatchObject({ status: "angenommen", betrag: 12.5, kaeuferTeamId: "M1", verkaeuferTeamId: "K1", rueckkaufVertragId: "klausel:a1:rueckkauf" });
    expect(angebote(r.gameState).find((a) => a.id === "x")!.status).toBe("abgelehnt");
    expect(zieheRueckkauf(r.gameState, "s", "M1", "klausel:a1:rueckkauf").ok).toBe(false);
    expect(vertraege(loeseRueckkaufEin(r.gameState, "klausel:a1:rueckkauf"))[0]!.erledigt).toBe(true);
  });

  it("fremdes Recht und leere Kasse gehen nicht", () => {
    expect(zieheRueckkauf(mitRecht(), "s", "V1", "klausel:a1:rueckkauf")).toMatchObject({ ok: false, grund: "kein_recht" });
    expect(zieheRueckkauf(mitRecht(spielstand({ cashM: 1 })), "s", "M1", "klausel:a1:rueckkauf")).toMatchObject({ ok: false, grund: "budget_reicht_nicht" });
  });

  it("KI zieht ihr Recht selbst, der Mensch nicht", () => {
    const ki = mitRecht(spielstand(), "M1", "K1", "p2");
    expect(angebote(kiZiehtRueckkaeufe(ki, "s")).map((a) => a.kaeuferTeamId)).toEqual(["K1"]);
    const mensch = mitRecht();
    expect(kiZiehtRueckkaeufe(mensch, "s")).toBe(mensch);
  });
});

describe("Rückkaufrecht am Tisch", () => {
  it("verlangt beim Verkauf: der Käufer rechnet es als Preis mit", () => {
    const gs = spielstand({ angebote: [kiAngebot()] });
    const a = tischAnsicht(gs, "M1", ziel);
    expect(a.ok && a.ansicht.werte.rueckkaufPotenzial != null).toBe(true);
    const r = tischZug(gs, "M1", ziel, { art: "legen", paket: paket(12, { rueckkauf: recht }) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(angebote(r.gameState)[0]!.klauseln?.rueckkauf).toEqual(recht);
  });

  it("ohne Stempel gibt es das Recht nicht", () => {
    const gs = spielstand({ angebote: [kiAngebot()] }) as any;
    gs.seasonState.klauselRueckkauf = undefined;
    const a = tischAnsicht(gs, "M1", ziel);
    expect(a.ok && a.ansicht.werte.rueckkaufPotenzial).toBeFalsy();
  });
});
