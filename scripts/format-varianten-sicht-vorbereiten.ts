/**
 * SICHTPRUEFUNG FORMAT-VARIANTEN (29.11., docs/design/format-varianten-bau-29-11.md): bucht auf einer SPIELSTAND-KOPIE den
 * AKTUELLEN Spieltag ueber den Produktionspfad (`runLocalMatchdayAutoRun`, KI-Aufstellungen, Vorlauf per Node-Quick-Sim), OHNE
 * zum naechsten Spieltag zu wechseln -- die Arena spielt danach das gebuchte Spiel ab (gezeigt = gebucht). Der Spielplan wird
 * NICHT veraendert: das zu Saisonbeginn gezogene Format des Spieltags bleibt, wie es ist.
 *
 *   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/format-varianten-sicht-vorbereiten.ts <saveId>
 *
 * UNTERZAHL (30.11., fuer die Sichtpruefung ungleicher Kader, z. B. Dreier-Shootout 5 gegen 4): `FV_LUECKE=<teamId>:<disziplinId>`
 * schreibt zuerst die KI-Aufstellungen aller Teams, leert beim genannten Team den letzten Platz dieser Disziplin und bucht dann,
 * ohne die gespeicherten Aufstellungen zu ueberschreiben. Nur auf der Kopie, nur zum Ansehen.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";

const [saveId] = process.argv.slice(2);
if (!process.env.OLY_APP_SQLITE_PATH || !saveId) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx ... <saveId>");

async function main() {
  const persistence = createPersistenceService();
  const gs = persistence.getSaveById(saveId!)!.gameState;
  const matchdayId = gs.matchdayState.matchdayId;
  const plan = (gs.seasonState.disciplineSchedule ?? []).find((e) => e.matchdayId === matchdayId);
  const formate = [plan?.discipline1?.disciplineId, plan?.discipline2?.disciplineId].map((d) => (d ? formatAnzeigeFuer(gs, d, matchdayId)?.marke ?? d : "–"));
  console.log(`${gs.season.id} ${matchdayId}: ${formate.join(" + ")}`);
  const luecke = process.env.FV_LUECKE?.split(":");
  if (luecke?.length === 2) {
    const [teamId, disziplinId] = luecke as [string, string];
    applyAiLegacyLineupBatchLocally({ saveId: saveId!, seasonId: gs.season.id, matchdayId, includeWarningTeams: true, overwriteExisting: true, forceAiTeams: true, dryRun: false }, persistence);
    const nach = persistence.getSaveById(saveId!)!.gameState;
    const drafts = nach.seasonState.lineupDrafts ?? [];
    const d = drafts.find((x) => x.matchdayId === matchdayId && x.teamId === teamId);
    const eigene = (d?.entries ?? []).filter((e) => e.disciplineId === disziplinId).sort((x, y) => x.slotIndex - y.slotIndex);
    if (!d || !eigene.length) throw new Error(`keine Aufstellung ${teamId}/${disziplinId}`);
    const weg = eigene[eigene.length - 1]!;
    d.entries = d.entries.filter((e) => e !== weg);
    d.status = "submitted";
    // Der KI-Schritt des Auto-Runs setzt KI-Teams neu auf; ein menschlich gesteuertes Team laesst er in Ruhe.
    const tcs = (nach.seasonState as unknown as { teamControlSettings?: Record<string, { controlMode?: string }> }).teamControlSettings;
    if (tcs?.[teamId]) tcs[teamId] = { ...tcs[teamId], controlMode: "manual" };
    // Unterzahl gibt es im Spiel nur bei zu kleinem Kader: wer nicht in der gekuerzten Aufstellung steht, ist heute verletzt.
    const imEinsatz = new Set(d.entries.map((e) => e.playerId));
    let verletzt = 0;
    for (const a of nach.seasonState.playerAvailabilityState ?? []) {
      if (a.teamId !== teamId || imEinsatz.has(a.playerId)) continue;
      Object.assign(a, { injuryStatus: "injured", injuryUntilMatchday: "season-99-matchday-1", injuredAtSeasonId: gs.season.id, injuredAtMatchdayId: matchdayId, injuryReason: "Sichtpruefung Unterzahl" });
      verletzt += 1;
    }
    console.log(`Unterzahl: ${verletzt} weitere ${teamId}-Spieler auf der Kopie verletzt`);
    persistence.saveSingleplayerState(saveId!, nach);
    console.log(`Unterzahl: ${teamId} ${disziplinId} ${eigene.length} -> ${eigene.length - 1} (Platz ${weg.slotIndex} geleert)`);
  }
  const lauf = await runLocalMatchdayAutoRun(
    {
      saveId: saveId!, seasonId: gs.season.id, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
      options: { includeWarningLineups: true, overwriteExistingLineups: !luecke, stopOnTie: false, advanceAfterCashApply: false, arenaModus: "quick-sim" },
    },
    persistence,
  );
  const vorlauf = lauf.steps.find((s) => s.key === "arena_vorlauf");
  console.log(`gebucht: ok=${lauf.ok} vorlauf=${String((vorlauf?.metrics as Record<string, unknown> | undefined)?.quickSimWeg ?? "–")} ${lauf.blockingReasons.slice(0, 3).join(" | ")}`);
  process.exit(lauf.ok ? 0 : 1);
}
void main();
