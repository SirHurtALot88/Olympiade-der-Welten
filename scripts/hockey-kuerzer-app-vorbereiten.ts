/**
 * HOCKEY KUERZER: SPIELSTAND FUER DIE ABNAHME IN DER ECHTEN APP (01.12., docs/design/hockey-kuerzer-01-12.md Abschnitt 6).
 *
 * Legt auf einer SPIELSTAND-KOPIE ein neues Battle-Spiel mit 32 KI-Teams an (Preset solo_1 ohne menschliches Team, Liga-Draft wie in
 * scripts/miss-pp-skala.ts), bucht Spieltag fuer Spieltag ueber den Produktionspfad (`runLocalMatchdayAutoRun`, Node-Quick-Sim) und haelt
 * am ersten Spieltag an, dessen Plan Hockey im Feldspiel (nicht Shootout) enthaelt: dieser Spieltag wird gebucht, aber NICHT
 * weitergeschaltet -- die Arena spielt danach das gebuchte Spiel ab (gezeigt = gebucht, Bildfolge: scripts/spielzeit-app-lauf.sh).
 *
 *   OLY_APP_SQLITE_PATH=<kopie> [HK_VOR_HOCKEY=1] [HK_SAVE_ID=<saveId>] npx tsx scripts/hockey-kuerzer-app-vorbereiten.ts
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { runLocalMatchdayAutoRun, MATCHDAY_AUTO_RUN_CONFIRM_TOKEN } from "@/lib/season/matchday-auto-run-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { fuehreLigaSetupDraftAus } from "@/lib/game/league-setup-draft-service";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";
import { hockeyModusFuer } from "@/lib/resolve/hockey-modus";
import { spielzeitRegelFuer } from "@/lib/resolve/spielzeit-regel";

if (!process.env.OLY_APP_SQLITE_PATH) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx scripts/hockey-kuerzer-app-vorbereiten.ts");

async function main() {
  const t0 = Date.now();
  const persistence = createPersistenceService();
  persistence.bootstrapSingleplayerSave();
  // FORTSETZEN (HK_SAVE_ID=<saveId>): einen in derselben Kopie angelegten Spielstand weiterbuchen (z. B. nach einem Vorlauf-Abbruch unter Last).
  let saveId = process.env.HK_SAVE_ID?.trim() ?? "";
  if (!saveId) {
    const input = { presetId: "solo_1" as const, gameMode: "battle" as const };
    const angelegt = applyNewGameSetup({ ...input, confirmToken: previewNewGameSetup(input).confirmToken }, persistence, { ownerId: null });
    saveId = angelegt.save.saveId;
    await fuehreLigaSetupDraftAus({
      persistence, saveId, seasonId: persistence.getSaveById(saveId)!.gameState.season.id, callerWritableTeamIds: null, excludeTeamIds: [], logPrefix: "[hockey-app]",
    });
    persistence.saveSingleplayerState(
      saveId,
      applyGameModeOwnership(persistence.getSaveById(saveId)!.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }),
    );
  }
  console.log(`save=${saveId} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  for (let i = 0; i < 20; i += 1) {
    const gs = persistence.getSaveById(saveId)!.gameState;
    const matchdayId = gs.matchdayState.matchdayId;
    const plan = (gs.seasonState.disciplineSchedule ?? []).find((e) => e.matchdayId === matchdayId);
    const disz = [plan?.discipline1, plan?.discipline2].filter(Boolean).map((d) => d!.disciplineId);
    const hockeyFeld = disz.includes("hockey") && hockeyModusFuer(gs, matchdayId) === "feld";
    // HK_VOR_HOCKEY=1: vor dem Hockey-Spieltag anhalten (nicht buchen) -- gebucht wird erst mit dem endgueltigen Motor (zweiter Aufruf mit HK_SAVE_ID).
    if (hockeyFeld && process.env.HK_VOR_HOCKEY === "1") { console.log(`VOR HOCKEY-SPIELTAG ${matchdayId}, nicht gebucht. saveId=${saveId}`); process.exit(0); }
    const buche = (arenaModus: "quick-sim" | "inline") => runLocalMatchdayAutoRun(
      {
        saveId, seasonId: gs.season.id, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
        options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false, arenaModus },
      },
      persistence,
    );
    let lauf = await buche("quick-sim");
    // Faellt der Node-Lauf aus (Timeout unter Last), startet der Chromium-Rueckfall im Hintergrund: warten und erneut versuchen (Muster miss-pp-skala.ts).
    for (let v = 0; !lauf.ok && lauf.blockingReasons.includes("arena_vorlauf_laeuft") && v < 120; v += 1) {
      await new Promise((r) => setTimeout(r, 5000));
      lauf = await buche("inline");
    }
    if (!lauf.ok) { console.log(`${matchdayId} blockiert: ${lauf.blockingReasons.slice(0, 3).join(" | ")}`); process.exit(1); }
    console.log(`${matchdayId} gebucht (${disz.join(" + ")}) (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    if (hockeyFeld) {
      const nach = persistence.getSaveById(saveId)!.gameState;
      console.log(`HOCKEY-SPIELTAG ${matchdayId}: Feldspiel, Spielzeit-Regel ${spielzeitRegelFuer(nach, matchdayId)}, gebucht, nicht weitergeschaltet. saveId=${saveId}`);
      process.exit(0);
    }
    const adv = await executeMatchdayAdvance({ saveId, seasonId: gs.season.id, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN }, persistence);
    if (!adv.ok || !adv.applied) { console.log(`Spieltagswechsel blockiert: ${adv.blockingReasons.join(" | ")}`); process.exit(1); }
  }
  console.log("kein Hockey-Feldspiel in 20 Spieltagen");
  process.exit(1);
}
void main();
