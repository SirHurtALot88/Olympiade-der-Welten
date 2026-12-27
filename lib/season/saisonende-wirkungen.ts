/**
 * WAS AM ENDE DER POSTSEASON-WOCHEN PASSIERT (27.12., Paket P6). Aufgerufen aus `fuehreWochenWirkungAus`, also nur in Spielen mit
 * Saisonkalender. Es sind dieselben Wege, die heute die Saisonende-Seite per Knopf geht, in derselben Reihenfolge; nichts davon
 * bucht doppelt (jeder Schritt fragt zuerst, ob er schon geschehen ist).
 *
 *   Woche 1 (Aufstiegsspiele): offene Playoff-Spiele rechnen, dann die Saisonabrechnung buchen. Damit steht am großen Abend fest,
 *   wer auf- und absteigt.
 *   Woche 2 (der große Abend): die Saisonende-Kette bis zu den Verträgen (Entwicklung, Karriereenden, Vertragslaufzeiten).
 *   Woche 3 (Abschiede): nichts. „Neue Saison“ (Fenster, Kader, Spielplan) hängt an ihrem eigenen Knopf.
 *
 * Ein Schritt, der sperrt, wird nur gemeldet: die Seite der Folgewoche bietet ihn zum Nachholen an.
 */
import type { PersistenceService } from "@/lib/persistence/types";
import { CASH_PRIZE_APPLY_CONFIRM_TOKEN, executeCashPrizeApply } from "@/lib/season/cash-prize-apply-service";
import { playoffVorSaisonwechsel } from "@/lib/season/playoff-arena";
import { getSeasonEndPayoutStatus } from "@/lib/season/season-end-sponsor-payout-status";
import { advanceSeasonTransitionToTransferWindow } from "@/lib/season/season-transition-service";

/** Woche 1 vorbei: Playoff zu Ende rechnen und die Saison abrechnen. */
export async function schliesseAufstiegsWocheAb(saveId: string, persistence: PersistenceService): Promise<string[]> {
  const meldungen: string[] = [];
  const save = persistence.getSaveById(saveId);
  if (!save) return ["save_not_found"];

  const playoff = await playoffVorSaisonwechsel(save);
  meldungen.push(...playoff.warnings);
  if (playoff.gameState !== save.gameState) persistence.saveSingleplayerState(saveId, playoff.gameState);

  const stand = persistence.getSaveById(saveId)?.gameState ?? playoff.gameState;
  if (getSeasonEndPayoutStatus(stand, stand.season.id) !== "paid") {
    const ergebnis = await executeCashPrizeApply(
      {
        saveId,
        seasonId: stand.season.id,
        matchdayId: stand.matchdayState?.matchdayId,
        source: "sqlite",
        phase: "season_end",
        dryRun: false,
        execute: true,
        confirm: CASH_PRIZE_APPLY_CONFIRM_TOKEN,
      },
      persistence,
    );
    meldungen.push(...ergebnis.blockingReasons);
  }
  return meldungen;
}

/** Woche 2 vorbei: die Kette bis zu den Verträgen. Zwei Züge, weil sie bei Karriereenden einmal an der Übersicht hält. */
export async function schliesseAbendWocheAb(saveId: string, persistence: PersistenceService): Promise<string[]> {
  const meldungen: string[] = [];
  for (let zug = 0; zug < 2; zug += 1) {
    const save = persistence.getSaveById(saveId);
    if (!save) return [...meldungen, "save_not_found"];
    if (zug > 0 && save.gameState.gamePhase !== "karriereenden") break;
    const ergebnis = await advanceSeasonTransitionToTransferWindow(save, persistence);
    meldungen.push(...ergebnis.blockingReasons);
  }
  return meldungen;
}

