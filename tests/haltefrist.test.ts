/** HALTEFRIST (29.12., docs/regeln/haltefrist.md): Haltefrist der KI, kein Rueckholen, hoechstens ein Wechsel je Spieler und Fenster. */
import { describe, expect, it } from "vitest";
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { haltefristFenster, haltefristSperrt, kiRueckholSperre, schonGewechseltImFenster } from "@/lib/market/haltefrist";
import { haltefristFuer, stempleHaltefrist, stempleHaltefristNeuesSpiel } from "@/lib/resolve/haltefrist";

const eintrag = (saison: number, spieltag: number, art: "buy" | "sell", klub: string): TransferHistoryEntry =>
  ({ id: `${saison}-${spieltag}-${art}-${klub}`, playerId: "p1", seasonId: `season-${saison}`, matchdayId: `season-${saison}-matchday-${spieltag}`, seasonLabel: "", transferType: art, fromTeamId: art === "sell" ? klub : null, toTeamId: art === "buy" ? klub : null, fee: 10, salary: 1, marketValue: 10, happenedAt: "" }) as TransferHistoryEntry;

function stand(saison: number, spieltag: number, verlauf: TransferHistoryEntry[], opt: { kasse?: number; mensch?: boolean; alt?: boolean } = {}): GameState {
  const id = `season-${saison}`;
  return {
    gamePhase: "season_active",
    season: { id, matchdayIds: Array.from({ length: 20 }, (_, i) => `${id}-matchday-${i + 1}`) },
    matchdayState: { matchdayId: `${id}-matchday-${spieltag}` },
    teams: [{ teamId: "A-A", shortCode: "A-A", cash: opt.kasse ?? 50 }],
    rosters: [],
    transferHistory: verlauf,
    seasonState: {
      seasonId: id,
      haltefrist: { seasonId: id, wechsel: [{ ab: null, format: opt.alt ? "alt" : "neu" }], ...(opt.alt ? {} : { ursprung: "neu" }) },
      teamControlSettings: { "A-A": { teamId: "A-A", controlMode: opt.mensch ? "manual" : "ai" } },
    },
  } as unknown as GameState;
}

describe("Haltefrist", () => {
  const kauf = [eintrag(2, 1, "buy", "A-A")];

  it("haelt einen Zugang eine Saison, also ueber das Winterfenster hinaus", () => {
    expect(haltefristSperrt(stand(2, 11, kauf), "A-A", "p1")).toBe(true);
    expect(haltefristSperrt(stand(3, 1, kauf), "A-A", "p1")).toBe(false);
  });

  it("Ausnahmen: Kasse im Minus, sehr gutes Angebot, Menschen-Klub, altes Spiel", () => {
    expect(haltefristSperrt(stand(2, 11, kauf, { kasse: -1 }), "A-A", "p1")).toBe(false);
    expect(haltefristSperrt(stand(2, 11, kauf), "A-A", "p1", 11.5)).toBe(false);
    expect(haltefristSperrt(stand(2, 11, kauf), "A-A", "p1", 11)).toBe(true);
    expect(haltefristSperrt(stand(2, 11, kauf, { mensch: true }), "A-A", "p1")).toBe(false);
    expect(haltefristSperrt(stand(2, 11, kauf, { alt: true }), "A-A", "p1")).toBe(false);
  });

  it("Draft in Saison 1 ist frei, echter Kauf und spaeteres Auffuellen sind gesperrt", () => {
    const zugang = (saison: number, spieltag: number, source: string) => [{ ...eintrag(saison, spieltag, "buy", "A-A"), source }];
    expect(haltefristSperrt(stand(1, 11, zugang(1, 1, "ai_roster_fill")), "A-A", "p1")).toBe(false);
    expect(haltefristSperrt(stand(1, 11, zugang(1, 1, "ai_preseason_market_buy")), "A-A", "p1")).toBe(true);
    expect(haltefristSperrt(stand(1, 11, zugang(1, 3, "ai_roster_fill")), "A-A", "p1")).toBe(true);
    expect(haltefristSperrt(stand(2, 11, zugang(2, 1, "ai_roster_fill")), "A-A", "p1")).toBe(true);
  });

  it("KI holt einen gerade Verkauften erst nach einer Saison zurueck", () => {
    const verkauf = [eintrag(2, 11, "sell", "A-A")];
    expect(kiRueckholSperre(stand(3, 1, verkauf), "A-A", "p1")).toBe(true);
    expect(kiRueckholSperre(stand(3, 11, verkauf), "A-A", "p1")).toBe(false);
  });

  it("hoechstens ein Wechsel je Fenster, auch fuer Menschen; im naechsten Fenster wieder frei", () => {
    expect(schonGewechseltImFenster(stand(2, 1, kauf, { mensch: true }), "p1")).toBe(true);
    expect(schonGewechseltImFenster(stand(2, 11, kauf, { mensch: true }), "p1")).toBe(false);
    // Zugang am letzten Spieltag (Saisonende) zaehlt zum Sommerfenster der naechsten Saison.
    expect(schonGewechseltImFenster(stand(3, 1, [eintrag(2, 20, "buy", "A-A")]), "p1")).toBe(true);
  });

  it("der Startdraft ist kein Wechsel, weder Mensch- noch KI-Pick, auch Nula; ein Marktkauf danach schon", () => {
    const zugang = (source: string) => ({ ...eintrag(1, 1, "buy", "A-A"), source }) as TransferHistoryEntry;
    const draft = (verlauf: TransferHistoryEntry[]) => {
      const s = stand(1, 1, verlauf, { mensch: true });
      s.seasonState.ligaDraft = { verlauf: [{ art: "pick", teamId: "A-A", playerId: "p1" }] } as never;
      return s;
    };
    expect(schonGewechseltImFenster(stand(1, 1, [zugang("ai_roster_fill")]), "p1")).toBe(false);
    expect(schonGewechseltImFenster(stand(1, 1, [zugang("nula_mascot_rule_buy")]), "p1")).toBe(false);
    // Mensch-Pick: steht wie ein Marktkauf im Verlauf, nur der Draft-Verlauf weist ihn aus.
    expect(schonGewechseltImFenster(draft([zugang("manual_transfermarkt_buy")]), "p1")).toBe(false);
    expect(schonGewechseltImFenster(stand(1, 1, [zugang("manual_transfermarkt_buy")]), "p1")).toBe(true);
    // Gedraftet, abgegeben, noch vor Spieltag 1 von einem anderen Klub gekauft: das ist ein Wechsel.
    const weiter = { ...eintrag(1, 1, "buy", "B-B"), source: "manual_transfermarkt_buy" } as TransferHistoryEntry;
    expect(schonGewechseltImFenster(draft([weiter, zugang("manual_transfermarkt_buy")]), "p1")).toBe(true);
  });

  it("es zaehlt der juengste Eintrag, egal wie der Verlauf sortiert ist", () => {
    const alt = eintrag(1, 1, "buy", "A-A");
    const neu = eintrag(3, 1, "buy", "A-A");
    for (const verlauf of [[neu, alt], [alt, neu]]) {
      expect(schonGewechseltImFenster(stand(3, 1, verlauf), "p1")).toBe(true);
      expect(haltefristSperrt(stand(3, 11, verlauf), "A-A", "p1")).toBe(true);
    }
  });

  it("nur neue Spiele: Laden schaltet nie auf neu", () => {
    const leer = { ...stand(2, 1, []), seasonState: { seasonId: "season-2" } } as unknown as GameState;
    expect(haltefristFuer(stempleHaltefrist(leer))).toBe("alt");
    expect(haltefristFuer(stempleHaltefristNeuesSpiel(leer))).toBe("neu");
  });
});

describe("Haltefrist gestreut (30.12., Marke neu2)", () => {
  const gestreut = (saison: number, spieltag: number, verlauf: TransferHistoryEntry[]) => {
    const gs = stand(saison, spieltag, verlauf);
    gs.seasonState.haltefrist!.ursprung = "neu2";
    return gs;
  };
  const kaeufe = (laufzeit: number | undefined, spieltag = 1) =>
    Array.from({ length: 200 }, (_, i) => ({ ...eintrag(2, spieltag, "buy", "A-A"), playerId: `p${i}`, remainingContractLength: laufzeit }) as TransferHistoryEntry);
  const fristen = (verlauf: TransferHistoryEntry[]) => new Set(verlauf.map((z) => haltefristFenster(gestreut(2, 11, verlauf), z)));

  it("haelt je Kauf 3 oder 4 Fenster, alte Marke bleibt bei 2", () => {
    const v = kaeufe(4);
    expect([...fristen(v)].sort()).toEqual([3, 4]);
    expect(haltefristFenster(stand(2, 11, v), v[0]!)).toBe(2);
    expect(haltefristSperrt(gestreut(3, 1, v), "A-A", "p1")).toBe(true);
  });

  it("endet der Vertrag vorher, gibt ein Teil der Kaeufe das letzte Fenster frei", () => {
    expect([...fristen(kaeufe(2))].sort()).toEqual([3, 4]); // Sommerkauf: letztes Fenster 3
    expect([...fristen(kaeufe(2, 11))].sort()).toEqual([2, 3, 4]); // Winterkauf: letztes Fenster 2
  });

  it("Zurueckholen erst nach anderthalb Saisons; `fest` kehrt zur alten Frist zurueck", () => {
    const verkauf = [eintrag(2, 1, "sell", "A-A")];
    expect(kiRueckholSperre(gestreut(3, 1, verkauf), "A-A", "p1")).toBe(true);
    process.env.OLY_HALTEFRIST = "fest";
    try {
      expect(kiRueckholSperre(gestreut(3, 1, verkauf), "A-A", "p1")).toBe(false);
    } finally {
      delete process.env.OLY_HALTEFRIST;
    }
  });

  it("neues Spiel bekommt die Marke neu2 und behaelt sie beim Laden", () => {
    const leer = { ...stand(2, 1, []), seasonState: { seasonId: "season-2" } } as unknown as GameState;
    const neu = stempleHaltefristNeuesSpiel(leer);
    expect(neu.seasonState.haltefrist?.ursprung).toBe("neu2");
    expect(stempleHaltefrist(stempleHaltefristNeuesSpiel(neu)).seasonState.haltefrist?.ursprung).toBe("neu2");
  });
});
