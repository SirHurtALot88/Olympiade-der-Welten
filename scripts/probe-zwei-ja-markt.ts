/**
 * MESSLAUF ZWEI JA (28.12.): Marktrunde (Verlängerungen und Verkäufe, dann Käufe) auf einer WEGWERF-KOPIE, mit oder ohne Teil "zwei-ja".
 * Nutzung: OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/probe-zwei-ja-markt.ts <mit|ohne> [herz]
 */
import fs from "node:fs";

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { runTransferWindowSession } from "@/lib/ai/ai-transfer-window-session-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

async function main() {
  const mit = process.argv[2] === "mit";
  const persistence = createPersistenceService();
  const save = persistence.getActiveSave();
  if (!save) process.exit(2);
  const teile = mit ? ["beziehungen", "versprechen", "zwei-ja"] : ["beziehungen", "versprechen"];
  if (process.argv[3] === "herz") teile.push("herz");
  // Lücken und auslaufende Verträge herstellen, damit es etwas zu kaufen und zu verlängern gibt: je Klub 3 weg, jeder dritte Vertrag läuft aus.
  const raus = new Set(save.gameState.teams.flatMap((t) => save.gameState.rosters.filter((r) => r.teamId === t.teamId).sort((a, b) => (a.salary ?? 0) - (b.salary ?? 0)).slice(0, 3).map((r) => r.id)));
  const rosters = save.gameState.rosters.filter((r) => !raus.has(r.id)).map((r, i) => (i % 3 === 0 ? { ...r, contractLength: 0 } : r));
  persistence.saveSingleplayerState(save.saveId, {
    ...save.gameState,
    rosters,
    teams: save.gameState.teams.map((t) => ({ ...t, cash: t.cash + 60 })),
    seasonState: { ...save.gameState.seasonState, ligaDraft: undefined, menschenRegel: { seasonId: save.gameState.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } },
  } as typeof save.gameState);
  const vorher = persistence.getSaveById(save.saveId)!.gameState;
  const groesseVorher = JSON.stringify(vorher).length;
  const t0 = performance.now();
  for (const phase of ["season_end", "preseason"] as const) {
    await runTransferWindowSession({ saveId: save.saveId, seasonId: vorher.season.id, persistence, phase, teamScope: "ai", preseasonBuyMode: "convergence_loop", maxLeagueRounds: 1 });
  }
  const sekunden = (performance.now() - t0) / 1000;
  const nachher = persistence.getSaveById(save.saveId)!.gameState;
  const hist = (nachher.transferHistory ?? []).slice(0, (nachher.transferHistory ?? []).length);
  const neu = hist.filter((h) => !(vorher.transferHistory ?? []).some((v) => v.id === h.id));
  const zahl = (t: string) => neu.filter((h) => h.transferType === t).length;
  const groessen = nachher.teams.map((t) => nachher.rosters.filter((r) => r.teamId === t.teamId).length);
  console.log(
    mit ? "MIT " : "OHNE",
    `Dauer ${sekunden.toFixed(1)} s`,
    `Speicherspitze ${(process.resourceUsage().maxRSS / 1024).toFixed(0)} MB`,
    `Stand ${(groesseVorher / 1e6).toFixed(2)} -> ${(JSON.stringify(nachher).length / 1e6).toFixed(2)} MB`,
    `Käufe ${zahl("buy")} Verkäufe ${zahl("sell")} Verlängerungen ${nachher.rosters.filter((r) => vorher.rosters.some((v) => v.id === r.id && v.contractLength !== r.contractLength)).length}`,
    `Kader ${Math.min(...groessen)}-${Math.max(...groessen)} Datei ${fs.statSync(process.env.OLY_APP_SQLITE_PATH!).size}`,
  );
}
void main();
