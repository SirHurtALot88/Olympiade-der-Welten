/**
 * PROBE HERZ (28.12.): wie viele Spieler die Bindungsschwelle erreichen und was die Abfrage kostet. Kein Saisonlauf, schreibt nichts.
 * Grobe Hochrechnung: das Saisonende des Klub-Buchs wird N-mal auf demselben Kader gebucht (keine Wechsel, keine Titel).
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/probe-herz.ts
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { bucheKlubSaisonende, klubBuchVon, klubWert } from "@/lib/klub/klub-buch";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { HERZ, herzensklubVon, herzVerzicht } from "@/lib/wechsel/herz";

const save = createPersistenceService().getActiveSave();
if (!save) process.exit(2);
let gs = save.gameState;
for (let n = 1; n <= 7; n++) {
  const vorher = { ...gs, season: { ...gs.season, id: `season-${n}`, name: `Season ${n}` }, seasonState: { ...gs.seasonState, seasonId: `season-${n}`, klubBuch: n === 1 ? undefined : gs.seasonState.klubBuch } } as typeof gs;
  gs = bucheKlubSaisonende(vorher, vorher);
  if (n < HERZ.saisonsAb) continue;
  const paare = klubBuchVon(gs)?.paare ?? {};
  const lang = Object.entries(paare).flatMap(([id, je]) => Object.values(je).filter((p) => p.s >= HERZ.saisonsAb).map((p) => ({ id, wert: klubWert(p) })));
  const ab = (wert: number) => new Set(lang.filter((x) => x.wert >= wert).map((x) => x.id)).size;
  const alt = Object.keys(paare).filter((id) => herzensklubVon(gs, id) && (alterVonSpieler(gs, id) ?? 0) >= HERZ.alterAb).length;
  console.log(`nach ${n} Saisons: Bindung >=50 ${ab(50)}, >=60 ${ab(60)}, >=70 ${ab(70)}, >=80 ${ab(80)}; >=${HERZ.bindungAb} und ab ${HERZ.alterAb}: ${alt}`);
}

const stand = { ...gs, seasonState: { ...gs.seasonState, menschenRegel: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" as const }], ursprung: "neu" as const, teile: ["herz"] } } } as typeof gs;
const alt = stand.players.flatMap((p) => {
  const k = herzensklubVon(stand, p.id);
  return k && (alterVonSpieler(stand, p.id) ?? 0) >= HERZ.alterAb ? [{ p, k }] : [];
});
for (const { p, k } of alt.slice(0, 5)) {
  // Beispiel: er ist heute nicht mehr dort.
  const frei = { ...stand, rosters: stand.rosters.filter((r) => r.playerId !== p.id) };
  console.log(`  ${p.name} (${alterVonSpieler(stand, p.id)}) -> ${stand.teams.find((t) => t.teamId === k.teamId)?.name}, Bindung ${k.bindung}, Verzicht ${Math.round((herzVerzicht(frei, p, k.teamId, false)?.anteil ?? 0) * 100)} %`);
}

const t0 = performance.now();
let abfragen = 0;
for (const p of stand.players) for (const t of stand.teams) if (++abfragen) herzVerzicht(stand, p, t.teamId, false);
console.log(`${abfragen} Abfragen in ${((performance.now() - t0) / 1000).toFixed(2)} s; Heap ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB, RSS max ${(process.resourceUsage().maxRSS / 1024).toFixed(0)} MB`);
