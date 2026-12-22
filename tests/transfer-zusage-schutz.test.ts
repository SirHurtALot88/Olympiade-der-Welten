import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AngebotStatus, GameState } from "@/lib/data/olyDataTypes";
import { hatZugesagtenWechsel } from "@/lib/market/angebot-lesen";
import { fuehreVerkaufsVormerkungenAus } from "@/lib/market/verkauf-vormerkung";
import { offeneFolgejahre } from "@/lib/morale/contract-dissolution-service";

const { verkaufSpy } = vi.hoisted(() => ({ verkaufSpy: vi.fn() }));
vi.mock("@/lib/market/transfermarkt-local-service", () => ({ executeLocalTransfermarktSell: verkaufSpy }));
vi.mock("@/lib/market/transfer-window-policy", () => ({ isTransferSellPhaseOpen: () => true }));
vi.mock("@/lib/market/spielervermittler-markt", () => ({ fuehreVermittlerAuftraegeAus: vi.fn() }));

function angebot(status: AngebotStatus, seasonId = "season-1") {
  return { id: "a1", seasonId, status, verkaeuferTeamId: "A", kaeuferTeamId: "B", playerId: "p1" };
}

function spielstand(rest: Record<string, unknown> = {}): GameState {
  return {
    season: { id: "season-1", currentMatchday: 10, matchdayIds: [] },
    players: [],
    teams: [],
    logs: [],
    rosters: [{ id: "r1", teamId: "A", playerId: "p1" }],
    seasonState: { seasonId: "season-1", ...rest },
  } as unknown as GameState;
}

describe("Zugesagter Wechsel: kein anderer Weg gibt den Spieler an den Markt", () => {
  beforeEach(() => verkaufSpy.mockReset());

  it("nur ein angenommenes Angebot der laufenden Saison sperrt", () => {
    expect(hatZugesagtenWechsel(spielstand({ angebote: [angebot("angenommen")] }), "A", "p1")).toBe(true);
    expect(hatZugesagtenWechsel(spielstand({ angebote: [angebot("offen")] }), "A", "p1")).toBe(false);
    expect(hatZugesagtenWechsel(spielstand({ angebote: [angebot("ausgefuehrt")] }), "A", "p1")).toBe(false);
    expect(hatZugesagtenWechsel(spielstand({ angebote: [angebot("angenommen", "season-0")] }), "A", "p1")).toBe(false);
    expect(hatZugesagtenWechsel(spielstand({ angebote: [angebot("angenommen")] }), "B", "p1")).toBe(false);
  });

  it("die Verkaufs-Vormerkung laesst den zugesagten Spieler liegen", () => {
    const gameState = spielstand({
      angebote: [angebot("angenommen")],
      verkaufVormerkungen: [{ id: "v1", teamId: "A", activePlayerId: "r1", playerId: "p1" }],
    });
    const gespeichert: GameState[] = [];
    const persistence = {
      getSaveById: () => ({ saveId: "s", status: "active", gameState }),
      saveSingleplayerState: (_id: string, stand: GameState) => gespeichert.push(stand),
    } as never;

    expect(fuehreVerkaufsVormerkungenAus({ saveId: "s", persistence })).toEqual([]);
    expect(verkaufSpy).not.toHaveBeenCalled();
    expect(gespeichert[0]?.seasonState.verkaufVormerkungen).toHaveLength(1);
  });
});

describe("Vertragsaufloesung am Saisonende", () => {
  it("nach der Saisonende-Alterung sind alle gezaehlten Jahre offen", () => {
    const vorher = spielstand();
    const nachher = spielstand({
      preSeasonWorkflowLogs: [{ stepId: "season_end_contract_tick", fromSeasonId: "season-1", status: "applied" }],
    });
    expect(offeneFolgejahre(vorher, 3)).toBe(2);
    expect(offeneFolgejahre(nachher, 2)).toBe(2);
    expect(offeneFolgejahre(vorher, 0)).toBe(0);
  });
});
