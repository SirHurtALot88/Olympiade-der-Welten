/**
 * BLOCKER (22.12., Online-Raum-Probe): Wer Project Suicide führt, konnte das Budget-Gespräch nie unterschreiben („Es wurde
 * schon gekauft“) und kam nicht in den Draft. Ursache: die Nula-Sonderregel bucht Nula beim Anlegen als Kauf.
 * Diese Suite legt beide Wege echt an (Solo „Neues Spiel“ und Online-Raum), unterschreibt und startet den Draft.
 */
import { describe, expect, it } from "vitest";

import { BUDGET_VORSCHLAG, budgetGespraechSperre, kaeufeDieserSaison, unterschreibeBudgetVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { starteLigaDraft } from "@/lib/draft/liga-draft-dienst";
import { applyNewGameSetup, createRoomCoopSave, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";

const PS = "P-S";
const NULA = "player-2311-nula";
const ZEIT_MS = 180_000;

function pruefeBudgetUndDraft(saveId: string, menschenTeams: string[]) {
  const persistence = createPersistenceService();
  const laden = () => persistence.getSaveById(saveId)!;

  for (const teamId of menschenTeams) {
    const gs = laden().gameState;
    expect(kaeufeDieserSaison(gs, teamId)).toBe(0);
    expect(budgetGespraechSperre(gs, teamId)).toBeNull();
    const u = unterschreibeBudgetVereinbarung(gs, teamId, BUDGET_VORSCHLAG, "user_local");
    expect(u.meldung).toContain("Vereinbart");
    expect(u.ok).toBe(true);
    persistence.saveSingleplayerState(saveId, u.gameState);
  }

  const draft = starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: menschenTeams });
  expect(draft.status).not.toBe("fertig");
  expect(draft.saisonId).toBe(laden().gameState.season.id);
}

describe("Project Suicide kommt trotz Nula durch Budget-Gespräch und Draft-Start", () => {
  it(
    "Solo: Neues Spiel mit P-S",
    () => {
      resetDatabaseForTests();
      const persistence = createPersistenceService();
      const basis = { presetId: "custom" as const, gameMode: "battle" as const, chrisTeamIds: [PS], saveName: "PS Solo" };
      const vorschau = previewNewGameSetup(basis);
      const angelegt = applyNewGameSetup({ ...basis, confirmToken: vorschau.confirmToken }, persistence, { ownerId: null });
      // Vorbedingung: Nula steht schon im Kader und im Transferverlauf, sonst prüft der Test nichts.
      const gs = persistence.getSaveById(angelegt.save.saveId)!.gameState;
      expect(gs.rosters.some((r) => r.teamId === PS && r.playerId === NULA)).toBe(true);
      expect(gs.transferHistory.some((e) => e.toTeamId === PS && e.playerId === NULA)).toBe(true);
      pruefeBudgetUndDraft(angelegt.save.saveId, [PS]);
    },
    ZEIT_MS,
  );

  it(
    "Online-Raum: P-S und ein zweiter Mensch",
    () => {
      resetDatabaseForTests();
      const { saveId } = createRoomCoopSave({ chrisTeamIds: [PS], frankyTeamIds: ["M-S"], roomCode: "PSPS-0001" }, createPersistenceService());
      pruefeBudgetUndDraft(saveId, [PS, "M-S"]);
    },
    ZEIT_MS,
  );
});
