// KADERFAMILIE UNTER EINEM MATRIX-STAND (31.12.): die Messkader tragen ihre Eignung (`d`) aus der offiziellen Matrix. Wer mit dem Messhebel
// `matrixStand` misst, muss die Eignung genauso nachziehen wie das neue Spiel (lib/resolve/matrix-stand-regel.ts: gespeicherter Wert plus
// Unterschied alt -> neu), sonst misst rho gegen die alte Eignung.
//   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/kaderfamilie-matrix-stand.ts max30 /tmp/kf-max30.json
import { readFileSync, writeFileSync } from "node:fs";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { buildLeagueDisciplineRatingsForPlayers } from "@/lib/player-formulas/discipline-rating-engine";
import { MATRIX_TAUSCH_JE_STAND, type MatrixStandNeu } from "@/lib/player-generator/matrix-stand";

const [stand, ziel] = process.argv.slice(2) as [MatrixStandNeu, string];
const tausch = MATRIX_TAUSCH_JE_STAND[stand];
if (!tausch || !ziel) throw new Error("Aufruf: <stand> <zieldatei>");
const repo = createSaveRepository();
const gameState = repo.getSaveById(repo.listSaves()[0].saveId)!.gameState;
const alt = buildLeagueDisciplineRatingsForPlayers(gameState.players, "alt");
const neu = buildLeagueDisciplineRatingsForPlayers(gameState.players, stand);
const familie = JSON.parse(readFileSync("data/generated/kaderfamilie-live-save.json", "utf8"));
let fehlt = 0, gesamt = 0;
for (const v of familie.varianten) {
  for (const p of [...v.heim, ...v.gast]) {
    gesamt++;
    const a = alt.get(p.id), n = neu.get(p.id);
    if (!a || !n) { fehlt++; continue; }
    for (const id of Object.keys(tausch)) {
      if (p.d[id] != null) p.d[id] = Math.round(Math.min(100, Math.max(0, p.d[id] + (n[id] ?? 0) - (a[id] ?? 0))) * 100) / 100;
    }
  }
}
writeFileSync(ziel, JSON.stringify(familie));
console.log(`${ziel}: ${gesamt} Spieler, ${fehlt} ohne Liga-Eintrag`);
