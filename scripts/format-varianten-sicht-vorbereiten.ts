/**
 * SICHTPRUEFUNG FORMAT-VARIANTEN (29.11., docs/design/format-varianten-bau-29-11.md): bucht auf einer SPIELSTAND-KOPIE den
 * AKTUELLEN Spieltag ueber den Produktionspfad (`runLocalMatchdayAutoRun`, KI-Aufstellungen, Vorlauf per Node-Quick-Sim), OHNE
 * zum naechsten Spieltag zu wechseln -- die Arena spielt danach das gebuchte Spiel ab (gezeigt = gebucht). Der Spielplan wird
 * NICHT veraendert: das zu Saisonbeginn gezogene Format des Spieltags bleibt, wie es ist.
 *
 *   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/format-varianten-sicht-vorbereiten.ts <saveId>
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";

const [saveId] = process.argv.slice(2);
if (!process.env.OLY_APP_SQLITE_PATH || !saveId) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx ... <saveId>");

async function main() {
  const persistence = createPersistenceService();
  const gs = persistence.getSaveById(saveId!)!.gameState;
  const matchdayId = gs.matchdayState.matchdayId;
  const plan = (gs.seasonState.disciplineSchedule ?? []).find((e) => e.matchdayId === matchdayId);
  const formate = [plan?.discipline1?.disciplineId, plan?.discipline2?.disciplineId].map((d) => (d ? formatAnzeigeFuer(gs, d, matchdayId)?.marke ?? d : "–"));
  console.log(`${gs.season.id} ${matchdayId}: ${formate.join(" + ")}`);
  const lauf = await runLocalMatchdayAutoRun(
    {
      saveId: saveId!, seasonId: gs.season.id, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
      options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false, arenaModus: "quick-sim" },
    },
    persistence,
  );
  const vorlauf = lauf.steps.find((s) => s.key === "arena_vorlauf");
  console.log(`gebucht: ok=${lauf.ok} vorlauf=${String((vorlauf?.metrics as Record<string, unknown> | undefined)?.quickSimWeg ?? "–")} ${lauf.blockingReasons.slice(0, 3).join(" | ")}`);
  process.exit(lauf.ok ? 0 : 1);
}
void main();
