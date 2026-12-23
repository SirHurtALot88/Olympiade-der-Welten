import { describe, expect, it } from "vitest";

import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import {
  buildSoldPlayerSeasonBans,
  isPlayerTransferBuyBlocked,
  rueckkehrMindestAbloese,
  SOLD_PLAYER_SEASON_COOLDOWN_BLOCKER,
} from "@/lib/market/transfer-sold-cooldown";
import { CONTRACT_DISSOLUTION_TRANSFER_PHASE, CONTRACT_DISSOLUTION_TRANSFER_SOURCE } from "@/lib/morale/contract-dissolution-service";

function createSellEntry(partial?: Partial<TransferHistoryEntry>): TransferHistoryEntry {
  return {
    id: partial?.id ?? "sell-1",
    playerId: partial?.playerId ?? "player-1",
    seasonId: partial?.seasonId ?? "season-2",
    transferType: partial?.transferType ?? "sell",
    phase: partial?.phase,
    fromTeamId: partial?.fromTeamId ?? "A-A",
    toTeamId: null,
    fee: partial?.fee ?? 25,
    salary: partial?.salary ?? 5,
    marketValue: partial?.marketValue ?? 25,
    remainingContractLength: partial?.remainingContractLength ?? 1,
    happenedAt: partial?.happenedAt ?? "2027-01-01T00:00:00.000Z",
    seasonLabel: partial?.seasonLabel ?? "Season 2",
    source: partial?.source ?? "manual_transfermarkt_sell",
  };
}

describe("transfer-sold-cooldown", () => {
  it("blocks any team from buying a player sold in the current season", () => {
    const gameState = {
      season: { id: "season-2" },
      transferHistory: [createSellEntry()],
    } as GameState;

    expect(isPlayerTransferBuyBlocked({ gameState, playerId: "player-1", teamId: "B-B" })).toBe(true);
    expect(SOLD_PLAYER_SEASON_COOLDOWN_BLOCKER).toBe("player_sold_this_season_unavailable");
  });

  it("does not block players sold in a previous season", () => {
    const gameState = {
      season: { id: "season-3" },
      transferHistory: [createSellEntry({ seasonId: "season-2" })],
    } as GameState;

    expect(isPlayerTransferBuyBlocked({ gameState, playerId: "player-1", teamId: "B-B" })).toBe(false);
  });

  it("tracks the latest sell per player in a season", () => {
    const gameState = {
      season: { id: "season-2" },
      transferHistory: [
        createSellEntry({ id: "sell-old", happenedAt: "2027-01-01T00:00:00.000Z", fee: 10 }),
        createSellEntry({ id: "sell-new", happenedAt: "2027-02-01T00:00:00.000Z", fee: 30 }),
      ],
    } as GameState;

    const ban = buildSoldPlayerSeasonBans(gameState).get("player-1");
    expect(ban?.transferId).toBe("sell-new");
    expect(ban?.fee).toBe(30);
  });
});

describe("Vertragsende sperrt nicht (Chris 22.12.)", () => {
  const ende = (partial?: Partial<TransferHistoryEntry>) =>
    createSellEntry({ id: "ende-1", transferType: "contract_exit", source: "manual_contract_expiry", phase: "contract_renewal", happenedAt: "2027-03-01T00:00:00.000Z", fee: 30, ...partial });
  const stand = (seasonId: string, history: TransferHistoryEntry[]) => ({ season: { id: seasonId }, transferHistory: history }) as GameState;

  it("auch eine aeltere Verkaufs-Sperre faellt, wenn der Vertrag danach ausgelaufen ist; ein neuer Verkauf sperrt wieder", () => {
    const verkauf = createSellEntry({ happenedAt: "2027-01-01T00:00:00.000Z" });
    expect(isPlayerTransferBuyBlocked({ gameState: stand("season-2", [ende(), verkauf]), playerId: "player-1", teamId: "B-B" })).toBe(false);
    const wiederVerkauft = createSellEntry({ id: "sell-neu", happenedAt: "2027-04-01T00:00:00.000Z" });
    expect(isPlayerTransferBuyBlocked({ gameState: stand("season-2", [wiederVerkauft, ende(), verkauf]), playerId: "player-1", teamId: "B-B" })).toBe(true);
  });

  it("eine Aufloesung ist kein Auslaufen (Kennung wie im Aufloesungs-Dienst) und sperrt nur den alten Klub", () => {
    const aufgeloest = ende({ source: CONTRACT_DISSOLUTION_TRANSFER_SOURCE, phase: CONTRACT_DISSOLUTION_TRANSFER_PHASE });
    expect(isPlayerTransferBuyBlocked({ gameState: stand("season-2", [aufgeloest]), playerId: "player-1", teamId: "A-A" })).toBe(true);
    expect(isPlayerTransferBuyBlocked({ gameState: stand("season-2", [aufgeloest]), playerId: "player-1", teamId: "B-B" })).toBe(false);
    expect(rueckkehrMindestAbloese(stand("season-2", [aufgeloest]), "player-1", "A-A")).toBe(0);
  });

  it("Rueckholung durch den alten Klub kostet mindestens das Geld vom Vertragsende, andere Klubs und spaetere Saisons nicht", () => {
    const history = [ende()];
    expect(rueckkehrMindestAbloese(stand("season-2", history), "player-1", "A-A")).toBe(30);
    expect(rueckkehrMindestAbloese(stand("season-3", history), "player-1", "A-A")).toBe(30);
    expect(rueckkehrMindestAbloese(stand("season-4", history), "player-1", "A-A")).toBe(0);
    expect(rueckkehrMindestAbloese(stand("season-2", history), "player-1", "B-B")).toBe(0);
    expect(rueckkehrMindestAbloese(stand("season-2", [ende({ fee: 0 })]), "player-1", "A-A")).toBe(0);
  });
});
