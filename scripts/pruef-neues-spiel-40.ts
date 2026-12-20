/* eslint-disable no-console */
/**
 * LEGT EIN ECHTES NEUES BATTLE-SPIEL AN (wie die Oberfläche: `applyNewGameSetup` + Liga-Draft + Sponsoren, ein Mensch auf Voll KI)
 * und druckt die Kennung. Danach `scripts/pruef-eingeschaltet-lauf.ts --save <kennung> --tage N`.
 * Schreibt NUR in die SQLite, auf die `OLY_APP_SQLITE_PATH` zeigt (Kopie!).
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { kickoffLeagueSetupDraft } from "@/lib/game/league-setup-draft-service";
import { applyNewGameSetup, previewNewGameSetup, type NewGameSetupInput } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { chooseSponsorOfferForAiTeams } from "@/lib/sponsor/sponsor-offer-service";

async function main() {
  const persistence = createPersistenceService();
  const input: NewGameSetupInput = {
    presetId: "solo_1",
    gameMode: "battle",
    chrisTeamIds: ["M-M"],
    delegationByOwner: { chris: "voll_ki" },
    sandbox: true,
    saveName: "Prüflauf neues Spiel",
  };
  const preview = previewNewGameSetup(input);
  const ergebnis = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence);
  const saveId = ergebnis.save.saveId;
  const t0 = Date.now();
  kickoffLeagueSetupDraft({ persistence, saveId, seasonId: ergebnis.preview.seasonSetup.seasonId, excludeTeamIds: [], logPrefix: "[pruef]" });
  for (let i = 0; i < 300; i += 1) {
    const stand = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
    if (stand === "ready" || stand === "failed") {
      console.log(`Draft ${stand} nach ${Date.now() - t0} ms`);
      break;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const mitSponsoren = chooseSponsorOfferForAiTeams(persistence.getSaveById(saveId)!.gameState);
  persistence.saveSingleplayerState(saveId, mitSponsoren, {} as never);
  const g = persistence.getSaveById(saveId)!.gameState;
  console.log(`SAVE_ID ${saveId} | Teams ${g.teams.length} | Spieltage ${g.season.matchdayIds?.length} | Spieler ${g.players.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
