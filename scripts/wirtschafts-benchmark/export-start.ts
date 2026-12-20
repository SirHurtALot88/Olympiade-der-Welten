/**
 * START-ABBILD FÜR DEN BENCHMARK (20.12.): schreibt aus einem Spielstand-Abbild (immer eine KOPIE, `OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite`) je Spieler
 * Alter, Lebenslauf und die Lücke zum Potenzial (Potenzial minus Gesamtwert, so wie die Entfaltung sie rechnet) nach `data/generated/generationen-start.json`.
 *
 * WARUM: Die Spielerliste `data/generated/oly-player-stats.json` kennt ein anderes „Potenzial“ als der Spielstand (`playerPotential.hiddenPotentialScore`): dort liegt die Lücke
 * für alle Altersgruppen bei etwa 4, im Spiel sind es 13 bei den 18- bis 20-Jährigen und 1 bei den Älteren. Ohne diese Lücken überschätzt der Benchmark die
 * Wachstums-Entwicklung der Jungen nicht, sondern lässt sie gar nicht erst beginnen. Mit der Datei startet die Welt wie das echte Spiel.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/wirtschafts-benchmark/export-start.ts
 */
import fs from "node:fs";
import path from "node:path";

import { lebenslaufAlter } from "@/lib/alter/lebenslauf";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const p = createPersistenceService();
  const s = p.listSaves().at(-1)!;
  const gs: any = p.getSaveById(s.saveId)!.gameState;
  const pot = new Map<string, any>((gs.playerPotential ?? []).map((e: any) => [e.playerId, e]));
  const leben = new Map<string, any>((gs.playerLifecycle ?? []).map((e: any) => [e.playerId, e]));
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const zeilen: Array<[string, number, string, string, number, number, number, number]> = [];
  for (const pl of gs.players) {
    const l = leben.get(pl.id);
    const po = pot.get(pl.id);
    if (!l || typeof po?.hiddenPotentialScore !== "number" || !pl.attributeSheetStats) continue;
    const ovr = gesamtwertAusAttributen(pl.attributeSheetStats);
    zeilen.push([pl.id, lebenslaufAlter(l, 1), l.entwicklung, l.verlauf, l.abbauStart, l.abbauTempo, l.karriereEnde, r1(Math.max(0, po.hiddenPotentialScore - ovr))]);
  }
  const ziel = path.resolve("data/generated/generationen-start.json");
  fs.writeFileSync(ziel, JSON.stringify({ quelle: `Abbild ${s.saveId}, Saison 1`, spalten: ["id", "alter", "entwicklung", "verlauf", "abbauStart", "abbauTempo", "karriereEnde", "luecke"], zeilen }));
  console.log(`${zeilen.length} Spieler -> ${ziel}`);
}
void main();
