import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { EREIGNIS_VORLAGEN, type EreignisKontext } from "@/lib/ereignisse/katalog";
import { stelleBriefZu } from "@/lib/ereignisse/takt";

/** Chris 22.12.: Fuehrt der Computer Project Suicide, haelt er Nula mit seinen Antworten bei Laune. */
const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
const NULA = "player-2311-nula";

function spielstand(input: { controlMode: "ai" | "manual"; delegiert?: boolean; nulaTraits?: string[]; teamId?: string; cash?: number }): GameState {
  const teamId = input.teamId ?? "P-S";
  const spieler = [
    { id: NULA, name: "Nula", rating: 30, traitsPositive: input.nulaTraits ?? [], traitsNegative: [] },
    ...[1, 2, 3, 4].map((i) => ({ id: `p${i}`, name: `Spieler ${i}`, rating: 60 + i, traitsPositive: [], traitsNegative: [] })),
  ];
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: TAGE },
    matchdayState: { matchdayId: TAGE[4] },
    teams: [{ teamId, name: teamId, cash: input.cash ?? 50, humanControlled: input.controlMode === "manual" }],
    players: spieler,
    rosters: spieler.map((p) => ({ teamId, playerId: p.id, contractLength: 5 })),
    disciplines: [{ id: "d1", name: "Basketball" }],
    teamCaptains: [{ teamId, seasonId: "season-1", playerId: "p4" }],
    playerMoraleState: spieler.map((p) => ({ playerId: p.id, teamId, morale: 50 })),
    seasonState: {
      seasonId: "season-1",
      ereignisse: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      teamControlSettings: {
        [teamId]:
          input.controlMode === "ai"
            ? { controlMode: "ai" }
            : { controlMode: "manual", ownerId: "user_local", ...(input.delegiert ? { delegation: { stufe: "halbautomatik" } } : {}) },
      },
      matchdayResults: [{ id: "r4", seasonId: "season-1", matchdayId: TAGE[3] }],
      disciplineResults: [{ teamId, matchdayResultId: "r4", disciplineId: "d1", rank: 1, teamPoints: 2 }],
      lineupDrafts: [2, 3, 4].map((t) => ({ teamId, seasonId: "season-1", matchdayId: TAGE[t - 1], entries: [1, 2, 3, 4].map((i) => ({ playerId: `p${i}`, activePlayerId: `p${i}` })) })),
    },
  } as unknown as GameState;
}

const ctx = (gameState: GameState, teamId = "P-S"): EreignisKontext => ({ gameState, teamId, saveId: "s", seasonId: "season-1", spieltag: 5, halbserie: 1 });
/** Stellt „Die Kabine will feiern“ zu und gibt die gewaehlte Antwort zurueck. */
function feierAntwort(gs: GameState, teamId = "P-S") {
  const neu = stelleBriefZu(gs, ctx(gs, teamId), "T05", "team", gs.teams[0]!)!;
  return ereignisEintraege(neu)[0]!.antwort?.optionId;
}

describe("Ereignisse: Project Suicide haelt Nula bei Laune", () => {
  it("der Computer laesst feiern, weil es Nula gut tut (sonst bliebe es bei „Fokus halten“)", () => {
    // Kasse 10: unter der Schwelle (15), ab der ein KI-Klub sonst feiert.
    expect(feierAntwort(spielstand({ controlMode: "ai", cash: 10 }))).toBe("feiern");
    expect(feierAntwort(spielstand({ controlMode: "ai", cash: 10, teamId: "A-A" }), "A-A")).toBe("fokus");
  });

  it("delegiert nie mit Geld, leere Kasse zahlt nicht, der Mensch entscheidet selbst", () => {
    expect(feierAntwort(spielstand({ controlMode: "manual", delegiert: true }))).toBe("fokus");
    expect(feierAntwort(spielstand({ controlMode: "ai", cash: 0 }))).toBe("fokus");
    expect(feierAntwort(spielstand({ controlMode: "manual" }))).toBeUndefined();
  });

  it("will Nula spielen, verspricht der Computer nichts und bietet keinen Wechsel an", () => {
    const gs = spielstand({ controlMode: "ai" });
    const brief = EREIGNIS_VORLAGEN.S03.baue(ctx(gs))!;
    expect(brief.spielerId).toBe(NULA);
    expect(brief.optionen.map((o) => o.id)).toEqual(["zusagen", "vertroesten"]);
    const neu = stelleBriefZu(gs, ctx(gs), "S03", "spieler", gs.teams[0]!)!;
    expect(ereignisEintraege(neu)[0]!.antwort?.optionId).toBe("vertroesten");
  });

  it("ein alter Brief mit „Wechsel anbieten“ merkt Nula nicht zum Verkauf vor", () => {
    const gs = spielstand({ controlMode: "manual" });
    const alt = mitEreignisBuch(gs, [
      {
        id: "alt",
        katalogNr: "S03",
        teamId: "P-S",
        seasonId: "season-1",
        spieltag: 5,
        optionen: [{ id: "wechsel", label: "Wechsel anbieten", detail: "", folgen: [{ art: "vormerken", spielerId: NULA, wer: "Nula" }] }],
      } as never,
    ]);
    const nach = beantworteEreignis(alt, { eintragId: "alt", optionId: "wechsel", von: "mensch", saveId: "s", spieltag: 5 });
    expect(nach.gameState.seasonState.transferSellMarkers ?? []).toHaveLength(0);
  });
});
