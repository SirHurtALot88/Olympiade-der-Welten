/**
 * KI-KLUBS LASSEN NICHT LOCKER (Paket K3, Stempel `kiBeobachter`, Doku `docs/regeln/ki-beobachter.md`): Absagen festhalten, nachlegen, vertagen,
 * absagen; die Obergrenze steht mit der ersten Absage fest (keine Geldschleife); ohne die Regel passiert nichts.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/vorstand-budgetfreigabe", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({
  verkaeuferPreis: () => ({ ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null }),
}));

import type { GameState, KiNachfass } from "@/lib/data/olyDataTypes";
import { kiKaeuferAktiv } from "@/lib/market/angebot-vorgang";
import { kiNachfassRunde, nachfassGrenze, nachfassPlan, NACHFASSEN } from "@/lib/market/ki-nachfassen";
import { aufgegebenVon, merkeAbsagen, saisonAbschnitt } from "@/lib/market/ki-nachfassen-merken";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] };

function spielstand(opt: { regel?: boolean; angebote?: unknown[]; nachfassen?: KiNachfass[]; aktuell?: number } = {}): GameState {
  const aktuell = opt.aktuell ?? 4;
  const team = (teamId: string, mensch: boolean) => ({ teamId, name: `Team ${teamId}`, cash: 200, humanControlled: mensch });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: aktuell - 1 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      verhandlungRegel: stempel,
      verhandlungGeduld: stempel,
      verhandlungSpielraum: stempel,
      transferMitte: stempel,
      transferWechsel: stempel,
      transferImmer: stempel,
      angebotVorgang: stempel,
      kiAngebote: stempel,
      kiKaeufer: stempel,
      ...(opt.regel === false ? {} : { kiBeobachter: { ...stempel, ursprung: "neu" } }),
      kaufVormerkungen: [],
      angebote: opt.angebote ?? [],
      ...(opt.nachfassen ? { kiNachfassen: opt.nachfassen } : {}),
    },
    rosters: [
      { id: "r-p1", playerId: "p1", teamId: "M1", contractLength: 3 },
      { id: "r-p2", playerId: "p2", teamId: "K1", contractLength: 3 },
    ],
    teams: [team("M1", true), team("K1", false)],
    players: ["p1", "p2"].map((id) => ({ id, name: id, marketValue: 10 })),
    disciplines: [],
    teamIdentities: [],
    transferHistory: [],
    logs: [],
  } as unknown as GameState;
}

function abgelehnt(id: string, betrag: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    seasonId: "season-2",
    anbieterart: "ki",
    kaeuferTeamId: "K1",
    verkaeuferTeamId: "M1",
    playerId: "p1",
    activePlayerId: "r-p1",
    betrag,
    kiZahlung: 11,
    gestelltAm: MD[2],
    status: "abgelehnt",
    grund: null,
    reserviert: 0,
    ...extra,
  };
}

const plan = (extra: Partial<Parameters<typeof nachfassPlan>[0]> = {}) =>
  nachfassPlan({ wille: 0.8, charakter: "draufgaenger", gebot: 10, grenze: 14, nurSpaeter: false, schonVertagt: false, kasseFrei: 100, tausch: null, wuerfe: { will: 0.1, warten: 0.5, schritt: 0.5, tausch: 0.9 }, ...extra });

describe("Entscheidung", () => {
  it("wer will, legt mehr hin, aber nie über seine Grenze", () => {
    const p = plan();
    expect(p.art).toBe("mehr_geld");
    expect((p as { betrag: number }).betrag).toBeGreaterThan(10);
    expect((p as { betrag: number }).betrag).toBeLessThanOrEqual(14);
  });

  it("an der Grenze ist mehr Geld keine Antwort mehr", () => {
    expect(plan({ gebot: 14 })).toEqual({ art: "aufgegeben" });
  });

  it("wer nicht will, sagt ab; geduldige Manager warten manchmal", () => {
    expect(plan({ wille: 0.3, wuerfe: { will: 0.5, warten: 0.1, schritt: 0.5, tausch: 0.5 } })).toEqual({ art: "aufgegeben" });
    expect(plan({ wille: 0.3, charakter: "taktiker", wuerfe: { will: 0.5, warten: 0.1, schritt: 0.5, tausch: 0.5 } })).toEqual({ art: "spaeter" });
  });

  it("vertagt wird höchstens einmal", () => {
    expect(plan({ nurSpaeter: true })).toEqual({ art: "spaeter" });
    expect(plan({ nurSpaeter: true, schonVertagt: true })).toEqual({ art: "aufgegeben" });
  });

  it("reicht das Geld nicht, gibt er einen Spieler mit", () => {
    const p = plan({ kasseFrei: 6, tausch: { playerId: "p2", wert: 7 } });
    expect(p.art).toBe("tausch");
  });

  it("wiederholtes Ablehnen schraubt den Preis nie über die erste Grenze", () => {
    const grenze = nachfassGrenze({ zahlung: 11, hoechstpreisPlan: 12, wille: 0.95, charakter: "draufgaenger", marktwert: 10, gebot: 10 });
    expect(grenze).toBeLessThanOrEqual(NACHFASSEN.maxVielfachesMw * 10);
    let gebot = 10;
    let runden = 0;
    for (; runden < 50; runden += 1) {
      const p = plan({ gebot, grenze });
      if (p.art !== "mehr_geld") break;
      gebot = p.betrag;
    }
    expect(gebot).toBeLessThanOrEqual(grenze);
    expect(runden).toBeLessThan(10);
  });
});

describe("Absagen festhalten", () => {
  it("merkt sich die Absage eines Menschen genau einmal", () => {
    const gs = merkeAbsagen(spielstand({ angebote: [abgelehnt("a1", 10)] }));
    expect(gs.seasonState.kiNachfassen).toHaveLength(1);
    expect(gs.seasonState.kiNachfassen![0]).toMatchObject({ id: "a1", art: "offen", gebot: 10, zahlung: 11, abschnitt: saisonAbschnitt(gs) });
    expect(merkeAbsagen(gs)).toBe(gs);
  });

  it("ohne die Regel (laufende Spiele) passiert nichts", () => {
    const gs = spielstand({ regel: false, angebote: [abgelehnt("a1", 10)] });
    expect(merkeAbsagen(gs)).toBe(gs);
    expect(kiNachfassRunde(gs, { saveId: "s", will: () => null }).gameState).toBe(gs);
  });

  it("Angebote von Menschen und vom Vermittler zählen nicht", () => {
    const gs = spielstand({ angebote: [abgelehnt("a1", 10, { anbieterart: "mensch" }), abgelehnt("a2", 10, { vermittler: true })] });
    expect(merkeAbsagen(gs)).toBe(gs);
  });
});

describe("Ein Schritt am Spielstand", () => {
  const laeufe = Array.from({ length: 40 }, (_, i) => kiNachfassRunde(spielstand({ angebote: [abgelehnt("a1", 10)] }), { saveId: `save-${i}`, will: () => null }));

  it("die Testlage führt wirklich die KI als Käufer", () => {
    expect(kiKaeuferAktiv(spielstand())).toBe(true);
  });

  it("mal legt er nach, mal nicht: nicht vorhersehbar, aber je Spielstand fest", () => {
    const arten = new Set(laeufe.map((l) => l.gameState.seasonState.kiNachfassen![0]!.art));
    expect(arten.has("mehr_geld") || arten.has("tausch")).toBe(true);
    expect(arten.has("aufgegeben") || arten.has("spaeter")).toBe(true);
    const nochmal = kiNachfassRunde(spielstand({ angebote: [abgelehnt("a1", 10)] }), { saveId: "save-3", will: () => null });
    expect(nochmal.gameState.seasonState.kiNachfassen).toEqual(laeufe[3]!.gameState.seasonState.kiNachfassen);
  });

  it("das neue Angebot ist höher, gekennzeichnet und innerhalb der Grenze", () => {
    const mitAngebot = laeufe.filter((l) => l.neueAngebote > 0);
    expect(mitAngebot.length).toBeGreaterThan(0);
    for (const l of mitAngebot) {
      const eintrag = l.gameState.seasonState.kiNachfassen![0]!;
      const neu = l.gameState.seasonState.angebote!.find((a) => a.id === eintrag.neuesAngebotId)!;
      expect(neu).toMatchObject({ status: "offen", anbieterart: "ki", kaeuferTeamId: "K1", playerId: "p1", nachfass: { vorher: 10 } });
      expect(neu.betrag).toBeGreaterThan(10);
      expect(neu.betrag).toBeLessThanOrEqual(eintrag.grenze!);
      expect(neu.kiZahlung).toBe(eintrag.grenze);
    }
  });

  it("eine Ausstiegsklausel deckelt den ganzen Preis, und ohne höheres Angebot gibt er auf", () => {
    const mitKlausel = (betrag: number) => {
      const gs = spielstand({ angebote: [abgelehnt("a1", 10)] });
      (gs.rosters[0] as { ausstiegsKlausel?: unknown }).ausstiegsKlausel = { betrag, bisSaisonNr: 9 };
      (gs.seasonState as { verhandlungKlauseln?: unknown }).verhandlungKlauseln = stempel;
      return Array.from({ length: 40 }, (_, i) => kiNachfassRunde(gs, { saveId: `save-${i}`, will: () => null }));
    };
    for (const l of mitKlausel(10)) expect(l.neueAngebote).toBe(0);
    for (const l of mitKlausel(10.5)) {
      for (const neu of (l.gameState.seasonState.angebote ?? []).filter((a) => a.id !== "a1")) expect(neu.betrag).toBeLessThanOrEqual(10.5);
    }
  });

  it("wer abgesagt hat, wünscht sich den Spieler nicht mehr", () => {
    const ab = laeufe.find((l) => l.aufgegeben.includes("K1"))!;
    expect(ab).toBeTruthy();
    expect(aufgegebenVon(ab.gameState, "K1").has("p1")).toBe(true);
    // Und ein zweiter Schritt rührt ihn nicht mehr an.
    expect(kiNachfassRunde(ab.gameState, { saveId: "egal", will: () => null }).neueAngebote).toBe(0);
  });
});
