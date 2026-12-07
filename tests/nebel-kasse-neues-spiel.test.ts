/**
 * NEBEL-KASSE: ein NEUES SPIEL hat Vorstandsziele und -vertrauen aller 32 Teams von Anfang an auf dem Server; der Round-Trip
 * GET -> normalizeLoaded -> PUT laesst sie unveraendert, die KI-Neigung ist fuer KI-Teams nie null.
 */
import { describe, expect, it } from "vitest";

import { ergaenzeVorstandsStaende } from "@/lib/board/vorstand-staende-ergaenzen";
import { getTeamObjectiveAiBias } from "@/lib/board/team-season-objectives-service";
import { nebelKasseFuerBrowser, uebernehmeServerKassen } from "@/lib/finance/nebel-kasse-filter";
import { normalizeLoadedFoundationGameState } from "@/lib/foundation/tabs/foundation-page-module-helpers";
import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

describe("Nebel-Kasse: neues Spiel", () => {
  it("32 Teams haben Ziele und Vertrauen auf dem Server, Round-Trip aendert nichts, KI-Neigung vorhanden", () => {
    process.env.OLY_APP_SQLITE_PATH = `/tmp/oly-nebel-neu-${Math.random().toString(36).slice(2)}.sqlite`;
    const persistence = createPersistenceService();
    persistence.bootstrapSingleplayerSave();
    const input = { presetId: "solo_1" as const, gameMode: "battle" as const };
    const angelegt = applyNewGameSetup({ ...input, confirmToken: previewNewGameSetup(input).confirmToken }, persistence, { ownerId: null });
    const roh = persistence.getSaveById(angelegt.save.saveId)!.gameState;
    expect(roh.seasonState.teamSeasonObjectives ?? []).toHaveLength(0);

    const server = ergaenzeVorstandsStaende(roh);
    const sid = server.season.id;
    const teamsMitZielen = new Set((server.seasonState.teamSeasonObjectives ?? []).filter((o) => o.seasonId === sid).map((o) => o.teamId));
    expect(teamsMitZielen.size).toBe(server.teams.length);
    expect(Object.keys(server.seasonState.boardConfidence ?? {})).toHaveLength(server.teams.length);
    const mensch = Object.values(server.seasonState.teamControlSettings ?? {}).find((c) => c.controlMode === "manual")?.ownerId ?? "user_local";
    for (const t of server.teams) expect(getTeamObjectiveAiBias(server, t.teamId)).not.toBeNull();

    // GET (gefiltert) -> Browser normalisiert -> PUT: fremde Teams bitgleich zum Server
    const browser = normalizeLoadedFoundationGameState(JSON.parse(JSON.stringify(nebelKasseFuerBrowser(server, mensch))), { compactInitial: true });
    // Altes Spiel ohne Server-Staende: der Server ergaenzt vor dem Merge (wie im PUT), Body-Werte fremder Teams gelten nie.
    const put = uebernehmeServerKassen(browser, ergaenzeVorstandsStaende(roh), mensch);
    const fremd = (g: typeof server) => JSON.stringify(g.seasonState.teamSeasonObjectives!.filter((o) => o.seasonId === sid && o.teamId !== roh.teams[0]!.teamId && !Object.values(g.seasonState.teamControlSettings ?? {}).some((c) => c.controlMode === "manual" && c.teamId === o.teamId)));
    expect(fremd(put)).toBe(fremd(server));
    for (const t of server.teams) {
      const eigen = Object.values(server.seasonState.teamControlSettings ?? {}).some((c) => c.controlMode === "manual" && c.teamId === t.teamId);
      if (!eigen) expect(JSON.stringify(put.seasonState.boardConfidence?.[t.teamId])).toBe(JSON.stringify(server.seasonState.boardConfidence?.[t.teamId]));
    }
  }, 120000);
});
