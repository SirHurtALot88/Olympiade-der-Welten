/* eslint-disable no-console */
/**
 * PRÜFLAUF „ALLES EINGESCHALTETE“ AM ABBILD (19.12.): bucht N Spieltage und misst je Spieltag Zeit, Kassen, Kader, Wechsel
 * und Vertragsdaten. Schreibt NUR in die SQLite, auf die `OLY_APP_SQLITE_PATH` zeigt (immer eine KOPIE nehmen).
 *
 * Nutzung:
 *   OLY_APP_SQLITE_PATH=/tmp/lauf.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 \
 *     npx tsx scripts/pruef-eingeschaltet-lauf.ts --save <saveId> --tage 5
 *
 * Die menschlichen Teams bekommen je Spieltag eine KI-Aufstellung (wie `e2e-saisonende-am-save-abbild.ts`).
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { buildAiLegacyLineupPreviewWithModifiers } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { loadLocalLegacyLineupContext, saveLocalLegacyLineupDraft } from "@/lib/lineups/legacy-lineup-local-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } from "@/lib/season/matchday-auto-run-service";
import { pruefeArena } from "./saisonlauf-arena-pruefung";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

function arg(name: string, fallback: string | null = null) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const z = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

type Histo = Array<{ source?: string; transferType?: string; fee?: number; salary?: number; toTeamId?: string | null; fromTeamId?: string | null; playerId?: string; matchdayId?: string }>;

function messe(g: GameState) {
  const cash = g.teams.map((t) => t.cash);
  const proTeam = new Map<string, number>();
  for (const r of g.rosters) proTeam.set(r.teamId, (proTeam.get(r.teamId) ?? 0) + 1);
  const kader = g.teams.map((t) => proTeam.get(t.teamId) ?? 0);
  const gehaelter = g.rosters.map((r) => (r as unknown as { salary?: number }).salary ?? 0).filter((s) => s > 0);
  gehaelter.sort((a, b) => a - b);
  const laufzeit: Record<string, number> = {};
  for (const r of g.rosters) {
    const l = String((r as unknown as { contractLength?: number }).contractLength ?? "?");
    laufzeit[l] = (laufzeit[l] ?? 0) + 1;
  }
  return {
    phase: g.gamePhase,
    spieltag: g.matchdayState?.matchdayId,
    status: g.matchdayState?.status,
    kasseMin: Math.min(...cash),
    kasseMax: Math.max(...cash),
    kasseSumme: cash.reduce((a, b) => a + b, 0),
    negativ: g.teams.filter((t) => t.cash < 0).map((t) => `${t.teamId}:${z(t.cash)}`),
    kaderMin: Math.min(...kader),
    kaderMax: Math.max(...kader),
    kleinerSechs: g.teams.filter((t) => (proTeam.get(t.teamId) ?? 0) < 6).map((t) => t.teamId),
    gehaltMedian: gehaelter[Math.floor(gehaelter.length / 2)] ?? 0,
    gehaltMax: gehaelter[gehaelter.length - 1] ?? 0,
    gehaltSumme: gehaelter.reduce((a, b) => a + b, 0),
    laufzeit,
    historie: (g.transferHistory as unknown as Histo).length,
    bytes: Buffer.byteLength(JSON.stringify(g)),
  };
}

function histoNeu(vorher: GameState, nachher: GameState) {
  const alt = (vorher.transferHistory as unknown as Histo).length;
  const neu = (nachher.transferHistory as unknown as Histo).slice(alt);
  const nachQuelle: Record<string, { n: number; fee: number }> = {};
  for (const e of neu) {
    const k = `${e.source ?? "?"}/${e.transferType ?? "?"}`;
    nachQuelle[k] ??= { n: 0, fee: 0 };
    nachQuelle[k]!.n += 1;
    nachQuelle[k]!.fee += e.fee ?? 0;
  }
  return nachQuelle;
}

async function main() {
  let arenaGeprueft = false;
  const saveId = arg("--save");
  const tage = Number(arg("--tage", "5"));
  if (!saveId) throw new Error("--save <saveId> fehlt");
  const persistence = createPersistenceService();
  let g = persistence.getSaveById(saveId)!.gameState;
  console.log(`Start: ${saveId} | Saison ${g.season.id} | Teams ${g.teams.length}`);
  console.log("START", JSON.stringify(messe(g)));
  const stempel = ["gehaltskurve", "kaeuferGebot", "forderungAufschlag", "verlaengerungLeistung", "handgeldRegel", "schattenWelt", "transferMitte", "alterRegel"];
  console.log(
    "STEMPEL",
    JSON.stringify(Object.fromEntries(stempel.map((k) => [k, (g.seasonState as unknown as Record<string, unknown>)[k] ?? null]))),
  );

  for (let i = 1; i <= tage; i += 1) {
    const aktuell = persistence.getSaveById(saveId)!;
    if (isSeasonEndPhase(aktuell.gameState.gamePhase)) {
      console.log(`Saisonende erreicht nach ${i - 1} Spieltagen (Phase ${aktuell.gameState.gamePhase})`);
      break;
    }
    const vorher = aktuell.gameState;
    const seasonId = vorher.season.id;
    const matchdayId = vorher.matchdayState.matchdayId;
    const t0 = Date.now();
    for (const team of vorher.teams.filter((k) => k.humanControlled)) {
      const params = { saveId, seasonId, matchdayId, teamId: team.teamId };
      const kontext = loadLocalLegacyLineupContext(params);
      if (!kontext.ok) throw new Error(`Aufstellungskontext ${team.teamId}: ${kontext.errors.join(" | ")}`);
      const { preview, modifiers } = buildAiLegacyLineupPreviewWithModifiers(kontext.context, "sqlite");
      const gespeichert = saveLocalLegacyLineupDraft(params, preview.entries, modifiers, persistence);
      if (!gespeichert.ok && !gespeichert.errors.includes("lineup_draft_is_locked")) {
        throw new Error(`Aufstellung ${team.teamId}: ${gespeichert.errors.join(" | ")}`);
      }
    }
    const t1 = Date.now();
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
    const t2 = Date.now();
    if (!lauf.ok) {
      console.log(`FEHLER Auto-Run ${matchdayId}: ${lauf.blockingReasons.join(" | ").slice(0, 400)}`);
      break;
    }
    const weiter = await executeMatchdayAdvance(
      { saveId, seasonId, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN },
      persistence,
    );
    const t3 = Date.now();
    if (!weiter.ok || !weiter.applied) {
      console.log(`FEHLER Spieltagswechsel nach ${matchdayId}: ${weiter.blockingReasons.join(" | ").slice(0, 400)}`);
      break;
    }
    pruefeArena(persistence.getSaveById(saveId)!.gameState, seasonId, matchdayId, !arenaGeprueft);
    arenaGeprueft = true;
    // Das Fenster zur Saisonmitte laeuft detached im Hintergrund (Minuten): warten und Dauer messen.
    const mitteKey = `${seasonId}@mitte`;
    const tM = Date.now();
    for (let w = 0; w < 600; w += 1) {
      const lauf2 = (persistence.getSaveById(saveId)!.gameState.seasonState.aiPreseasonAutomationRuns as Record<string, { status?: string }> | undefined)?.[mitteKey];
      if (!lauf2) break;
      if (lauf2.status === "completed" || lauf2.status === "failed") break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    const mitteRun = (persistence.getSaveById(saveId)!.gameState.seasonState.aiPreseasonAutomationRuns as Record<string, unknown> | undefined)?.[mitteKey];
    if (mitteRun) console.log(`MITTE-FENSTER nach ${matchdayId}: wartete ${Date.now() - tM} ms`, JSON.stringify(mitteRun).slice(0, 1200));
    g = persistence.getSaveById(saveId)!.gameState;
    console.log(
      `TAG ${matchdayId} ms: aufstellen ${t1 - t0}, auto-run ${t2 - t1}, weiter ${t3 - t2}`,
      JSON.stringify(messe(g)),
      "NEU",
      JSON.stringify(histoNeu(vorher, g)),
    );
  }
  g = persistence.getSaveById(saveId)!.gameState;
  console.log("ENDE", JSON.stringify(messe(g)));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
