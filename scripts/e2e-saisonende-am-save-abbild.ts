/* eslint-disable no-console */
/**
 * E2E: DIE SAISONENDE-KETTE AN EINEM ECHTEN SPIELSTAND-ABBILD.
 *
 * WARUM ES DAS BRAUCHT: alle Tests zum Saisonende laufen auf Fixtures — zwei Teams, ein leerer
 * Spielplan, keine Historie. Die Fehler, die Chris gemeldet hat, entstanden aber genau da, wo
 * Fixtures nichts aussagen: 32 Teams, 3000 Spieler, eine gewachsene Transferhistorie und ein
 * Spielstand, der schon halb durch die Kette gelaufen ist. Zwei Beispiele, die kein Fixture hatte:
 *
 *   - `gamePhase: "preseason_management"` bei Spieltag 10 (die Doppeldeutigkeit, die den Liga-Draft
 *     erneut ausloeste)
 *   - `seasonTransition.currentStep` mit dem ALTEN Schrittnamen, den die umbenannte Kette nicht mehr
 *     kennt
 *
 * Dieses Skript faehrt die Kette am Abbild durch und prueft, was dabei herauskommen MUSS. Es
 * schreibt ausschliesslich in die Datenbank, auf die `OLY_APP_SQLITE_PATH` zeigt — bitte auf eine
 * KOPIE zeigen lassen, nicht auf einen Spielstand, der noch gespielt wird.
 *
 * Nutzung:
 *   OLY_APP_SQLITE_PATH=/pfad/zur/kopie.sqlite \
 *     npx tsx scripts/e2e-saisonende-am-save-abbild.ts --save <saveId>
 *
 * Ohne `--save` wird der aktive Spielstand genommen.
 *
 * Steht der Spielstand noch MITTEN in der Saison, bucht `--spiele-bis-saisonende` die restlichen Spieltage (Auto-Run; die
 * menschlichen Teams bekommen dafuer eine KI-Aufstellung ueber `saveLocalLegacyLineupDraft`, sonst meldet der Auto-Run
 * `missing_manual_lineup`). Danach laeuft wie in der App zuerst der Saisonabschluss (`runLocalSeasonCompletion`, Preisgelder und
 * Kassenabrechnung), erst dann die Uebergangskette — ohne ihn haelt die Kette bei `season_rewards` mit
 * `season_end_cash_settlement_pending`.
 *
 * Die KI verkauft am Saisonende bewusst NICHT mehr (Chris 18.11., gemeinsames Fenster: am Saisonende nur Verlaengern, verkauft wird
 * im Fenster vor der neuen Saison). `ai_season_end_sells_applied:0` ist deshalb richtig und wird geprueft; mit
 * `OLY_TRANSFERFENSTER_GEMEINSAM=0` gilt die alte Erwartung (Verkaeufe laufen).
 *
 * Ein Abbild bekommt man ueber den Branch `live-save` (siehe deploy/hetzner/push-live-save.sh):
 *   git show origin/live-save:data/online-saves/hetzner-live.sqlite.gz > abbild.gz
 *   gunzip -c abbild.gz > kopie.sqlite
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { buildAiLegacyLineupPreviewWithModifiers } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { loadLocalLegacyLineupContext, saveLocalLegacyLineupDraft } from "@/lib/lineups/legacy-lineup-local-service";
import { istTransferfensterGemeinsam } from "@/lib/market/transferfenster-gemeinsam";
import type { PersistenceService } from "@/lib/persistence/types";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { SEASON_COMPLETION_CONFIRM_TOKEN, runLocalSeasonCompletion } from "@/lib/season/season-completion-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase } from "@/lib/persistence/sqlite";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { advanceSeasonTransitionStep, buildSeasonTransitionPreview } from "@/lib/season/season-transition-service";

type Befund = { ok: boolean; text: string };

function parseArgs(argv: string[]) {
  let saveId: string | null = null;
  let spieleBisSaisonende = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--save" && argv[i + 1]) {
      saveId = argv[i + 1];
      i += 1;
    } else if (argv[i] === "--spiele-bis-saisonende") {
      spieleBisSaisonende = true;
    }
  }
  return { saveId, spieleBisSaisonende };
}

/**
 * Bucht die restlichen Spieltage bis zum Saisonende. Menschliche Teams bekommen eine KI-Aufstellung (Entwurf ueber
 * `saveLocalLegacyLineupDraft`), die KI-Teams stellt der Auto-Run selbst auf.
 */
async function spieleBisSaisonende(saveId: string, persistence: PersistenceService) {
  for (let i = 1; i <= 40; i += 1) {
    const aktuell = persistence.getSaveById(saveId);
    if (!aktuell || isSeasonEndPhase(aktuell.gameState.gamePhase)) return;
    const seasonId = aktuell.gameState.season.id;
    const matchdayId = aktuell.gameState.matchdayState.matchdayId;
    for (const team of aktuell.gameState.teams.filter((kandidat) => kandidat.humanControlled)) {
      const params = { saveId, seasonId, matchdayId, teamId: team.teamId };
      const kontext = loadLocalLegacyLineupContext(params);
      if (!kontext.ok) throw new Error(`Aufstellungskontext ${team.teamId}: ${kontext.errors.join(" | ")}`);
      const { preview, modifiers } = buildAiLegacyLineupPreviewWithModifiers(kontext.context, "sqlite");
      const gespeichert = saveLocalLegacyLineupDraft(params, preview.entries, modifiers, persistence);
      if (!gespeichert.ok) throw new Error(`Aufstellung ${team.teamId}: ${gespeichert.errors.join(" | ")}`);
    }
    const lauf = await runLocalMatchdayAutoRun(
      {
        saveId,
        seasonId,
        matchdayId,
        source: "sqlite",
        execute: true,
        dryRun: false,
        confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
        options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false },
      },
      persistence,
    );
    if (!lauf.ok) throw new Error(`Auto-Run ${matchdayId}: ${lauf.blockingReasons.join(" | ")}`);
    const weiter = await executeMatchdayAdvance(
      { saveId, seasonId, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN },
      persistence,
    );
    if (!weiter.ok || !weiter.applied) throw new Error(`Spieltagswechsel nach ${matchdayId}: ${weiter.blockingReasons.join(" | ")}`);
    console.log(`Spieltag    : ${matchdayId} gebucht`);
  }
}

function zaehleQuelle(gameState: GameState, quelle: string) {
  return (gameState.transferHistory as Array<{ source?: string | null }>).filter((entry) => entry.source === quelle)
    .length;
}

function leseRohePhase(saveId: string): string | null {
  try {
    const row = getDatabase()
      .prepare("SELECT payload_json FROM game_metadata WHERE save_id = ?")
      .get(saveId) as { payload_json?: string } | undefined;
    if (!row?.payload_json) return null;
    return (JSON.parse(row.payload_json) as { gamePhase?: string }).gamePhase ?? null;
  } catch {
    return null;
  }
}

function zustand(gameState: GameState) {
  return {
    phase: gameState.gamePhase ?? "(keine)",
    schritt: gameState.seasonTransition?.currentStep ?? "(keiner)",
    rosterFill: zaehleQuelle(gameState, "ai_roster_fill"),
    preseasonBuy: zaehleQuelle(gameState, "ai_preseason_market_buy"),
    kader: gameState.rosters.length,
  };
}

async function main() {
  const { saveId: gewaehlt, spieleBisSaisonende: spielen } = parseArgs(process.argv.slice(2));
  const persistence = createPersistenceService();
  const start = gewaehlt ? persistence.getSaveById(gewaehlt) : persistence.getActiveSave();
  if (!start) {
    console.error("Kein Spielstand gefunden. --save <saveId> angeben oder OLY_APP_SQLITE_PATH pruefen.");
    process.exit(2);
    return;
  }
  const saveId = start.saveId;
  let startStand = start;

  console.log(`Abbild     : ${process.env.OLY_APP_SQLITE_PATH ?? "(Standardpfad)"}`);
  console.log(`Spielstand : ${saveId} — ${start.name}`);

  // Der ROHWERT auf der Platte, absichtlich am Repository vorbei gelesen: die Ladekante schreibt
  // Altstaende um (`migrateLegacyPreseasonManagementPhase`), und genau diese Umschrift soll hier
  // nachgewiesen werden. Ueber `getSaveById` waere sie unsichtbar.
  const rohePhase = leseRohePhase(saveId);
  if (spielen && !isSeasonEndPhase(start.gameState.gamePhase)) {
    await spieleBisSaisonende(saveId, persistence);
    startStand = persistence.getSaveById(saveId) ?? start;
  }
  const vorher = zustand(startStand.gameState);
  console.log(
    `Ausgang    : Phase ${vorher.phase} | Schritt ${vorher.schritt} | ` +
      `ai_roster_fill ${vorher.rosterFill} | ai_preseason_market_buy ${vorher.preseasonBuy} | Kader ${vorher.kader}`,
  );

  if (!isSeasonEndPhase(startStand.gameState.gamePhase)) {
    console.error(
      `\nDieser Spielstand steht nicht am Saisonende (Phase ${vorher.phase}). ` +
        `Mit --spiele-bis-saisonende bucht das Skript die restlichen Spieltage vorher; sonst hat es hier nichts zu messen.`,
    );
    process.exit(2);
    return;
  }

  // Wie die App: erst der Saisonabschluss (Preisgelder, Kassenabrechnung), dann die Uebergangskette. Ohne ihn haelt sie bei
  // `season_rewards` (`season_end_cash_settlement_pending`).
  const abschluss = await runLocalSeasonCompletion(
    { saveId, seasonId: startStand.gameState.season.id, source: "sqlite", execute: true, dryRun: false, confirmToken: SEASON_COMPLETION_CONFIRM_TOKEN },
    persistence,
  );
  console.log(
    `Abschluss   : ${abschluss.ok && abschluss.applied ? "angewandt" : `nicht angewandt — ${abschluss.blockingReasons.join(", ") || "kein Grund genannt"}`}`,
  );

  // Bis zu so vielen Stationen, wie die Kette lang ist — die Schleife bricht ohnehin ab, sobald ein
  // Schritt nicht mehr anwendet.
  const stationen: string[] = [];
  let verkaufsMeldungen: string[] = [];
  for (let hop = 1; hop <= 9; hop += 1) {
    const aktuell = persistence.getSaveById(saveId);
    if (!aktuell) break;
    const vorschau = buildSeasonTransitionPreview(aktuell);
    const von = String(vorschau.transition.currentStep);
    const t0 = Date.now();
    const ergebnis = await advanceSeasonTransitionStep(aktuell, persistence);
    const dauer = ((Date.now() - t0) / 1000).toFixed(1);
    if (!ergebnis.applied) {
      console.log(`Hop ${hop}      : "${von}" haelt an — ${ergebnis.blockingReasons.join(", ") || "kein Grund genannt"}`);
      break;
    }
    stationen.push(`${von} → ${ergebnis.transition.currentStep}`);
    console.log(`Hop ${hop}      : ${von} → ${ergebnis.transition.currentStep}  (${dauer}s)`);
    verkaufsMeldungen = ergebnis.transition.warnings.filter((warnung) => warnung.startsWith("ai_season_end_sells"));
  }

  const ende = persistence.getSaveById(saveId);
  if (!ende) {
    console.error("Spielstand nach dem Durchlauf nicht mehr lesbar.");
    process.exit(1);
    return;
  }
  const nachher = zustand(ende.gameState);
  console.log(
    `Ende       : Phase ${nachher.phase} | ai_roster_fill ${nachher.rosterFill} | ` +
      `ai_preseason_market_buy ${nachher.preseasonBuy} | Kader ${nachher.kader}`,
  );

  const verkauft = vorher.kader - nachher.kader;
  const angewandt = verkaufsMeldungen.find((warnung) => warnung.startsWith("ai_season_end_sells_applied:"));
  const gescheitert = verkaufsMeldungen.find((warnung) => warnung.startsWith("ai_season_end_sells_failed:"));

  const befunde: Befund[] = [
    {
      // Der Kern: der Spielstand muss ueberhaupt bis ans Ende der Kette kommen. Genau das ging
      // nicht — "wir kommen nicht ueber das Saisonende hinaus".
      ok: nachher.phase === "next_season_ready",
      text: `Kette laeuft bis next_season_ready durch (steht auf ${nachher.phase})`,
    },
    {
      // Die Doppeldeutigkeit: ein Altstand traegt `preseason_management` auf der Platte, obwohl er
      // am Saisonende steht. Geprueft wird deshalb der ROHWERT gegen den aufgeloesten — ein
      // Vergleich nur auf dem geladenen Zustand koennte nie fehlschlagen, weil die Migration an der
      // Ladekante immer schon gelaufen ist.
      ok: rohePhase !== "preseason_management" || vorher.phase === "season_end_management",
      text:
        rohePhase === "preseason_management"
          ? `Altstand umgeschrieben: auf der Platte ${rohePhase} → geladen ${vorher.phase}`
          : `Phase auf der Platte bereits eindeutig (${rohePhase ?? "(keine)"})`,
    },
    {
      // Der gemeldete Fehler: der Liga-Draft feuerte am Saisonende erneut.
      ok: nachher.rosterFill === vorher.rosterFill,
      text: `kein neuer Liga-Draft (ai_roster_fill ${vorher.rosterFill} → ${nachher.rosterFill})`,
    },
    {
      ok: nachher.preseasonBuy === vorher.preseasonBuy,
      text: `keine KI-Kaeufe am Saisonende (ai_preseason_market_buy ${vorher.preseasonBuy} → ${nachher.preseasonBuy})`,
    },
    {
      // Gemeinsames Fenster (Standard): am Saisonende verkauft die KI nicht mehr, nur Verlaengern; `applied:0` ist richtig.
      // Mit OLY_TRANSFERFENSTER_GEMEINSAM=0 laufen die Verkaeufe wie frueher.
      ok: !gescheitert && (istTransferfensterGemeinsam() ? angewandt === "ai_season_end_sells_applied:0" || !angewandt : Boolean(angewandt)),
      text: istTransferfensterGemeinsam()
        ? `KI verkauft am Saisonende nicht (${angewandt ?? gescheitert ?? "keine Meldung"}, ${verkauft} Kaderplaetze frei)`
        : `KI-Verkaeufe sind gelaufen (${angewandt ?? gescheitert ?? "keine Meldung"}, ${verkauft} Kaderplaetze frei)`,
    },
  ];

  console.log("\n------------------------------------------------------------------");
  for (const befund of befunde) console.log(`${befund.ok ? "  OK  " : " FEHL "} ${befund.text}`);
  console.log("------------------------------------------------------------------");

  const gefallen = befunde.filter((befund) => !befund.ok);
  if (gefallen.length > 0) {
    console.error(`\n${gefallen.length} Prüfung(en) gefallen.`);
    process.exit(1);
  }
  console.log("\nAlle Prüfungen bestanden — der Spielstand kommt über das Saisonende.");
}

void main();
