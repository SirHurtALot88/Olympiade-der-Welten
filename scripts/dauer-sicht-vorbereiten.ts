/**
 * SICHTPRUEFUNG DAUER BREAKING/I-SPY (01.12., docs/design/dauer-breaking-ispy-01-12.md): spielt auf einer SPIELSTAND-KOPIE (neues Spiel,
 * 32 KI-Teams, nach dem Liga-Draft) per Quick-Sim bis zum ersten Spieltag, an dem eine der genannten Disziplinen im Spielplan steht, und
 * bucht dann diesen Spieltag (ohne zum naechsten zu wechseln) -- die Arena spielt danach das gebuchte Spiel ab (gezeigt = gebucht).
 *
 *   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/dauer-sicht-vorbereiten.ts <saveId> <disziplin[,disziplin]>
 *
 * Basis: `miss-teamfinanzen-saison.ts --seasons 1 --stop-after draft --keep` (Wegwerf-Datei, nie das Live-Abbild). Gibt am Ende
 * `SPIELTAG=<id> TEAM=<teamId>` aus (ein Team der Begegnung, fuer die App-URL).
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";

const [saveId, ziele] = process.argv.slice(2);
if (!process.env.OLY_APP_SQLITE_PATH || !saveId || !ziele) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx scripts/dauer-sicht-vorbereiten.ts <saveId> <disziplin[,disziplin]>");
const ZIELE = ziele.split(",");

async function main() {
  const persistence = createPersistenceService();
  for (let i = 0; i < 22; i += 1) {
    const gs = persistence.getSaveById(saveId!)!.gameState;
    const matchdayId = gs.matchdayState.matchdayId;
    const plan = (gs.seasonState.disciplineSchedule ?? []).find((e) => e.matchdayId === matchdayId);
    const heute = [plan?.discipline1?.disciplineId, plan?.discipline2?.disciplineId].filter(Boolean) as string[];
    const treffer = heute.filter((d) => ZIELE.includes(d));
    console.log(`${gs.season.id} ${matchdayId}: ${heute.join(" + ")}${treffer.length ? "  <- Ziel" : ""}`);
    const ziel = treffer.length > 0;
    // Schon gebucht (Fortsetzung auf einer Kopie, die ein frueherer Lauf bis zu einem Zielspieltag gebracht hat): nicht noch einmal rechnen.
    const gebucht = (gs.seasonState.matchdayResults ?? []).some((r) => r.seasonId === gs.season.id && r.matchdayId === matchdayId);
    if (gebucht && ziel && i === 0) {
      console.log(`bereits gebucht: ${matchdayId} (${treffer.join(", ")})`);
      console.log(`SPIELTAG=${matchdayId} TEAM=${gs.teams[0]!.teamId} SAISON=${gs.season.id}`);
      process.exit(0);
    }
    const lauf = gebucht ? { ok: true, blockingReasons: [] as string[] } : await runLocalMatchdayAutoRun(
      {
        saveId: saveId!, seasonId: gs.season.id, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
        options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false, arenaModus: "quick-sim" },
      },
      persistence,
    );
    if (!lauf.ok) { console.log(`blockiert: ${lauf.blockingReasons.slice(0, 3).join(" | ")}`); process.exit(1); }
    if (ziel) {
      const nach = persistence.getSaveById(saveId!)!.gameState;
      const team = nach.teams[0]!.teamId;
      console.log(`gebucht: ${matchdayId} (${treffer.join(", ")})`);
      console.log(`SPIELTAG=${matchdayId} TEAM=${team} SAISON=${nach.season.id}`);
      process.exit(0);
    }
    const adv = await executeMatchdayAdvance({ saveId: saveId!, seasonId: gs.season.id, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN }, persistence);
    if (!adv.ok || !adv.applied) { console.log(`Wechsel blockiert: ${adv.blockingReasons.join(" | ")}`); process.exit(1); }
  }
  console.log("kein Zielspieltag gefunden");
  process.exit(1);
}
void main();
