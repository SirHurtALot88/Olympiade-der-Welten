/**
 * RÜCKBLICK KOMPAKT AM ABBILD (19.12.): baut aus dem aktiven Spielstand einer KOPIE einen Schnappschuss, tut so, als wäre die Saison
 * vergangen, und vergleicht Größe und Anzeigen vor und nach der Verdichtung (lib/season/rueckblick-kompakt.ts).
 *
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 \
 *     npx tsx scripts/pruefe-rueckblick-am-abbild.ts <saveId> [anzahlSaisonen=1]
 *
 * Schreibt nichts. Exit 0 = alle Anzeigen vorher/nachher gleich, 1 = Abweichung.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import zlib from "node:zlib";
import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { buildEternalPlayerTable } from "@/lib/foundation/eternal-player-table";
import { berechnePpAreaFormBonusJeSpieltag } from "@/lib/foundation/pp-area-form-bonus";
import { buildPlayerAverageMatchdayFatigueBySeason } from "@/lib/foundation/player-season-fatigue-stats";
import { getSnapshotPlayerPerformances } from "@/lib/foundation/snapshot-player-performance";
import { computeTeamSeasonAverageMatchdayFatigue } from "@/lib/foundation/team-history-health-metrics";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { slimGameStateForWrite } from "@/lib/persistence/save-payload-slimming";
import { buildSeasonSnapshot } from "@/lib/season/season-snapshot-service";

const saveId = process.argv[2];
const anzahl = Number(process.argv[3] ?? "1");
if (!saveId) {
  console.error("Aufruf: pruefe-rueckblick-am-abbild.ts <saveId> [anzahlSaisonen]");
  process.exit(2);
}
const mb = (o: unknown) => Buffer.byteLength(JSON.stringify(o) ?? "") / 1e6;
const gz = (o: unknown) => zlib.gzipSync(JSON.stringify(o) ?? "").length / 1e6;
const f = (n: number) => n.toFixed(3);

const save = createPersistenceService().getSaveById(saveId);
if (!save) throw new Error(`Spielstand ${saveId} nicht gefunden`);
const g0 = save.gameState;
const echt = buildSeasonSnapshot(g0, g0.season.id, saveId);

// Vergangene Saisonen: Kopien des echten Schnappschusses unter eigenen Saison-Ids; die laufende Saison ist "season-99".
const snapshots: SeasonSnapshotRecord[] = Array.from({ length: anzahl }, (_, i) => ({
  ...structuredClone(echt),
  seasonId: `season-${i + 1}`,
  snapshotId: `season-snapshot__season-${i + 1}`,
}));
const voll: GameState = {
  ...g0,
  season: { ...g0.season, id: "season-99" },
  seasonState: { ...g0.seasonState, seasonSnapshots: snapshots },
};
const schlank = slimGameStateForWrite(voll);
const zweiter = slimGameStateForWrite(schlank);

const sVoll = voll.seasonState.seasonSnapshots![0]!;
const sSchlank = schlank.seasonState.seasonSnapshots![0]!;
console.log(`Spieltage im Schnappschuss: ${(echt.matchdayResults ?? []).length}, Auftrittszeilen: ${echt.playerDisciplinePerformances?.length}`);
console.log(`Schnappschuss JSON  voll ${f(mb(sVoll))} MB   verdichtet ${f(mb(sSchlank))} MB   (${((1 - mb(sSchlank) / mb(sVoll)) * 100).toFixed(0)} % weniger)`);
console.log(`Schnappschuss gzip  voll ${f(gz(sVoll))} MB   verdichtet ${f(gz(sSchlank))} MB`);
console.log(`Alle ${anzahl} Saison(en) im Spielstand: JSON ${f(mb(voll.seasonState.seasonSnapshots))} -> ${f(mb(schlank.seasonState.seasonSnapshots))} MB`);
for (const [k, v] of Object.entries(sSchlank)) {
  if (mb(v) > 0.02) console.log(`   verdichtet: ${k.padEnd(30)} ${f(mb(v))} MB`);
}

const fehler: string[] = [];
const gleich = (name: string, a: unknown, b: unknown) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`${ok ? "OK  " : "FEHL"} ${name}`);
  if (!ok) fehler.push(name);
};
gleich("Idempotenz (zweiter Durchlauf gibt dasselbe Objekt)", zweiter === schlank, true);
gleich("laufende Saison bleibt voll", slimGameStateForWrite({ ...voll, season: { ...voll.season, id: "season-1" }, seasonState: { ...voll.seasonState, seasonSnapshots: [snapshots[0]!] } }).seasonState.seasonSnapshots![0]!.verdichtet, undefined);
gleich("Ewige Tabelle Liga", buildEternalPlayerTable(voll, { kind: "league" }), buildEternalPlayerTable(schlank, { kind: "league" }));
for (const team of voll.teams.slice(0, 40)) {
  gleich(`Ewige Tabelle Team ${team.teamId}`, buildEternalPlayerTable(voll, { kind: "team", teamId: team.teamId }), buildEternalPlayerTable(schlank, { kind: "team", teamId: team.teamId }));
  gleich(`Team-Ermüdung ${team.teamId}`, computeTeamSeasonAverageMatchdayFatigue({ gameState: voll, teamId: team.teamId, seasonId: "season-1", snapshot: sVoll }), computeTeamSeasonAverageMatchdayFatigue({ gameState: schlank, teamId: team.teamId, seasonId: "season-1", snapshot: sSchlank }));
}
const spielerIds = [...new Set(getSnapshotPlayerPerformances(sVoll).map((z) => z.playerId))];
const ermVoll = spielerIds.map((id) => [...buildPlayerAverageMatchdayFatigueBySeason(voll, id)]);
const ermSchlank = spielerIds.map((id) => [...buildPlayerAverageMatchdayFatigueBySeason(schlank, id)]);
gleich(`Spieler-Ermüdung je Saison (${spielerIds.length} Spieler)`, ermVoll, ermSchlank);
console.log(`   davon mit Wert: ${ermVoll.filter((e) => e.length > 0).length}`);
gleich("Formbonus je Spieltag (vergangene Saison)", [...berechnePpAreaFormBonusJeSpieltag(voll, "season-1")].map(([k, v]) => [k, [...v]]), [...berechnePpAreaFormBonusJeSpieltag(schlank, "season-1")].map(([k, v]) => [k, [...v]]));
gleich("Spielerzeilen des Rückblicks", getSnapshotPlayerPerformances(sVoll), getSnapshotPlayerPerformances(sSchlank));
gleich("Abschlusstabelle", sVoll.finalStandings, sSchlank.finalStandings);
console.log(fehler.length === 0 ? "ERGEBNIS: alle Anzeigen gleich" : `ERGEBNIS: ${fehler.length} Abweichung(en): ${fehler.slice(0, 5).join("; ")}`);
process.exit(fehler.length === 0 ? 0 : 1);
