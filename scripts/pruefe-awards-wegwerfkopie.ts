/* eslint-disable no-console */
/** Liest die Wegwerf-Kopie (nur lesen) und zeigt, was Medaillen und Awards pro archivierter Saison tragen. OLY_APP_SQLITE_PATH unter /tmp setzen. */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { createPersistenceService } from "@/lib/persistence/persistence-service";

const pfad = process.env.OLY_APP_SQLITE_PATH ?? "";
if (!/^\/tmp\//.test(pfad)) throw new Error("OLY_APP_SQLITE_PATH muss unter /tmp liegen");
const p = createPersistenceService();
const save = p.getActiveSave() ?? p.listSaves?.()[0];
const id = process.argv[2] ?? (save as { saveId: string } | undefined)?.saveId;
const gs = p.getSaveById(id!)!.gameState;
console.log(`Spiel ${id}, Saison ${gs.season.id}, Spieltag ${gs.season.currentMatchday}, Regel ${JSON.stringify(gs.seasonState.awardsRegel?.regel)}, Wirkung-Vorsaison-Eintraege ${Object.keys(gs.seasonState.awardsRegel?.wirkungVorsaison ?? {}).length}`);
for (const s of gs.seasonState.seasonSnapshots ?? []) {
  const a = s.awardsVergabe;
  const je = new Map<string, number>();
  for (const z of a?.spieler ?? []) je.set(z.awardId, (je.get(z.awardId) ?? 0) + 1);
  console.log(`${s.seasonId}: Awards ${a?.spieler.length ?? "-"} (${[...je.entries()].map(([k, v]) => `${k}:${v}`).join(" ")}), Medaillen ${s.medaillenVergabe?.medaillen.length ?? "-"}, Tage ${Object.keys(a?.tage ?? {}).length}`);
}
