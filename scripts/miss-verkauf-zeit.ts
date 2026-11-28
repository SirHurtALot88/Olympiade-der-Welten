/* eslint-disable no-console */
/**
 * Misst die Serverzeit eines Verkaufs am Spielstand-Abbild (Auftrag 0c, docs/design/verkauf-offseason-performance-28-11.md).
 *
 *   OLY_APP_SQLITE_PATH=/pfad/zur/KOPIE.sqlite npx tsx scripts/miss-verkauf-zeit.ts [saveId] [exec] [teamNamensteil]
 *
 * Schreibt (mit `exec`) in die Datenbank, auf die der Pfad zeigt — nur auf eine Kopie zeigen lassen.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { executeLocalTransfermarktSell, previewLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase } from "@/lib/persistence/sqlite";

const jetzt = () => performance.now();
const persistence = createPersistenceService();
const zeilen = getDatabase().prepare("select save_id, name from saves").all() as Array<{ save_id: string; name: string }>;
console.log(zeilen.map((zeile) => `${zeile.save_id}: ${zeile.name}`).join("\n"));
const saveId = process.argv[2] && process.argv[2] !== "-" ? process.argv[2] : (persistence.getActiveSave()?.saveId as string);
let t0 = jetzt();
const save = persistence.getSaveById(saveId)!;
console.log("getSaveById", (jetzt() - t0).toFixed(0), "ms", "Phase", save.gameState.gamePhase, "Saison", save.gameState.season.id, "Spieltag", save.gameState.season.currentMatchday);
const gs = save.gameState;
const teilname = new RegExp(process.argv[4] ?? "peach", "i");
const team = gs.teams.find((t) => teilname.test(t.name ?? "")) ?? gs.teams[0];
console.log("Team", team.teamId, team.name);
const eintrag = gs.rosters.filter((r) => r.teamId === team.teamId)[0];
const params = { saveId, seasonId: gs.season.id, teamId: team.teamId, activePlayerId: eintrag.id };
console.log("Tor", evaluateGamePhaseAction(gs, "sell_players"));
for (let i = 0; i < 2; i += 1) {
  t0 = jetzt();
  const vorschau = previewLocalTransfermarktSell(params);
  console.log("Vorschau", (jetzt() - t0).toFixed(0), "ms", vorschau.canSell, vorschau.blockingReasons);
}
if (process.argv[3] === "exec") {
  const kader = gs.rosters.filter((r) => r.teamId === team.teamId);
  const anzahl = Number(process.argv[5] ?? 3);
  for (let i = 0; i < anzahl; i += 1) {
    const p = { ...params, activePlayerId: kader[i + 1].id };
    t0 = jetzt();
    const roh = persistence.getSaveById(saveId);
    const tLaden = jetzt() - t0;
    t0 = jetzt();
    previewLocalTransfermarktSell(p);
    const tVorschau = jetzt() - t0;
    t0 = jetzt();
    const ergebnis = executeLocalTransfermarktSell({ ...p, idempotencyKey: `m${Date.now()}-${i}` });
    console.log(`Verkauf ${i + 1}: Laden ${tLaden.toFixed(0)} ms | Vorschau ${tVorschau.toFixed(0)} ms | Ausfuehren (inkl. erneuter Vorschau + Speichern) ${(jetzt() - t0).toFixed(0)} ms`, ergebnis.canSell, ergebnis.transferCreated, roh ? "" : "");
  }
}
