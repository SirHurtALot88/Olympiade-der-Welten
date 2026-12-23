/**
 * AUSLANDSVERKAUF (22.12.): der Auslandsklub ist der Kaeufer, der Verkauf muss mit seinem Preis buchen. Ohne `vermittlerPreis` behandelte der Verkaufsweg ihn als
 * Abgabe an den freien Markt: unter dem Stempel `abgabeAufloesung` zahlte der Verkaeufer obendrauf die Abfindung, und bei leerer Kasse fiel das Angebot weg.
 */
import { describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({ verkaeufe: [] as Array<Record<string, unknown>> }));

vi.mock("@/lib/market/transfer-window-policy", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isTransferSellPhaseOpen: () => true,
}));
vi.mock("@/lib/schatten/auslands-kern", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  pruefeKauf: () => ({ ok: true, ersetzt: null }),
}));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createLocalTransfermarktRunContext: ({ save }: { save: unknown }) => ({ save, deferredWrites: 0 }),
  flushLocalTransfermarktRunContext: () => {},
  executeLocalTransfermarktSell: (params: Record<string, unknown>) => {
    dienst.verkaeufe.push(params);
    return { activePlayerRemoved: false, blockingReasons: ["nur_parameter_geprueft"] };
  },
}));

import { vollziehAngenommene } from "@/lib/schatten/auslands-angebote";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

const klub = SCHATTEN_STAMM[0]!;

describe("Auslandsverkauf bucht als Klubverkauf", () => {
  it("der Verkauf traegt den gebotenen Betrag als Preis (keine Marktabgabe)", () => {
    const gameState = {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["season-1-md-1"] },
      seasonState: {
        seasonId: "season-1",
        auslandsAngebotListe: [{ id: "a1", seasonId: "season-1", teamId: "T1", activePlayerId: "r1", playerId: "p1", kaeuferId: klub.id, betrag: 30, vk: 24, mw: 20, status: "angenommen" }],
      },
      schattenWelt: { teams: [{ id: klub.id, k: klub.kontinent, liga: 1, kasse: 1000, spieler: [] }] },
      players: [{ id: "p1", name: "p1", marketValue: 20 }],
      teams: [{ teamId: "T1", cash: 0 }],
      rosters: Array.from({ length: 14 }, (_, i) => ({ id: `r${i + 1}`, teamId: "T1", playerId: `p${i + 1}` })),
      transferHistory: [],
      logs: [],
    };
    const persistence = { getSaveById: () => ({ saveId: "s", status: "active", gameState }) };
    vollziehAngenommene({ saveId: "s", persistence: persistence as never });
    expect(dienst.verkaeufe).toHaveLength(1);
    expect(dienst.verkaeufe[0]).toMatchObject({ teamId: "T1", activePlayerId: "r1", vermittlerPreis: 30 });
  });
});

describe("Auslandsverkauf mit kleinem Kader (Stempel `abgangsRegeln`)", () => {
  const lauf = (controlMode: "manual" | "ai", mitStempel: boolean) => {
    dienst.verkaeufe.length = 0;
    const gameState = {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["season-1-md-1"] },
      seasonState: {
        seasonId: "season-1",
        ...(mitStempel ? { abgangsRegeln: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
        teamControlSettings: { T1: { teamId: "T1", controlMode, ownerId: controlMode === "manual" ? "user_local" : "ai" } },
        auslandsAngebotListe: [{ id: "a1", seasonId: "season-1", teamId: "T1", activePlayerId: "r1", playerId: "p1", kaeuferId: klub.id, betrag: 30, vk: 24, mw: 20, status: "angenommen" }],
      },
      schattenWelt: { teams: [{ id: klub.id, k: klub.kontinent, liga: 1, kasse: 1000, spieler: [] }] },
      players: [{ id: "p1", name: "p1", marketValue: 20 }],
      teams: [{ teamId: "T1", cash: 0, humanControlled: controlMode === "manual" }],
      rosters: Array.from({ length: 11 }, (_, i) => ({ id: `r${i + 1}`, teamId: "T1", playerId: `p${i + 1}` })),
      transferHistory: [],
      logs: [],
    };
    const persistence = { getSaveById: () => ({ saveId: "s", status: "active", gameState }) };
    vollziehAngenommene({ saveId: "s", persistence: persistence as never });
    return dienst.verkaeufe.length;
  };

  it("der Mensch darf immer verkaufen, KI-Teams behalten die Untergrenze, alte Spiele bleiben gleich", () => {
    expect(lauf("manual", true)).toBe(1);
    expect(lauf("ai", true)).toBe(0);
    expect(lauf("manual", false)).toBe(0);
  });
});
