/** HALTEFRIST (29.12., docs/regeln/haltefrist.md): Haltefrist der KI, kein Rueckholen, hoechstens ein Wechsel je Spieler und Fenster. */
import { describe, expect, it } from "vitest";
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { haltefristSperrt, kiRueckholSperre, schonGewechseltImFenster } from "@/lib/market/haltefrist";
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

  it("nur neue Spiele: Laden schaltet nie auf neu", () => {
    const leer = { ...stand(2, 1, []), seasonState: { seasonId: "season-2" } } as unknown as GameState;
    expect(haltefristFuer(stempleHaltefrist(leer))).toBe("alt");
    expect(haltefristFuer(stempleHaltefristNeuesSpiel(leer))).toBe("neu");
  });
});
