/**
 * PROBE ZWEI JA (28.12.): was die Rechnung am Abbild sagen würde (Nein-Quoten, häufigste Gründe, Zeit und Speicher). Schreibt nichts.
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/probe-zwei-ja.ts
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { pruefeZweiJa, zweiJaAktiv } from "@/lib/wechsel/zwei-ja-spielstand";

const save = createPersistenceService().getActiveSave();
if (!save) process.exit(2);
const gs = { ...save.gameState, seasonState: { ...save.gameState.seasonState, ligaDraft: undefined, menschenRegel: { seasonId: save.gameState.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: ["beziehungen", "versprechen", "zwei-ja"] } } } as typeof save.gameState;
console.log("aktiv", zweiJaAktiv(gs), "Spieler", gs.players.length, "Kader", gs.rosters.length, "Teams", gs.teams.length);

const zaehle = () => ({ n: 0, spielerNein: 0, klubNein: 0, knapp: 0, noGo: 0, gruende: new Map<string, number>() });
function werte(z: ReturnType<typeof zaehle>, p: NonNullable<ReturnType<typeof pruefeZweiJa>>) {
  z.n++;
  if (!p.spielerJa) z.spielerNein++;
  if (!p.klubJa) z.klubNein++;
  if (p.spieler.antwort === "knapp") z.knapp++;
  if (p.klub.noGo) z.noGo++;
  if (!p.klubJa) { const k = "klub:" + p.klub.staerkste.filter((g) => g.balken < 0).map((g) => g.id).join("+"); z.gruende.set(k, (z.gruende.get(k) ?? 0) + 1); }
  if (!p.spielerJa) for (const g of p.spieler.staerkste.filter((g) => g.balken < 0).slice(0, 1)) z.gruende.set(g.id, (z.gruende.get(g.id) ?? 0) + 1);
}
const zeige = (titel: string, z: ReturnType<typeof zaehle>) =>
  console.log(titel, `n=${z.n}`, `Spieler nein ${((100 * z.spielerNein) / z.n).toFixed(1)}%`, `knapp ${((100 * z.knapp) / z.n).toFixed(1)}%`, `Klub nein ${((100 * z.klubNein) / z.n).toFixed(1)}%`, `No-Go ${z.noGo}`, JSON.stringify([...z.gruende].sort((a, b) => b[1] - a[1]).slice(0, 8)));

// Verlängerung: jeder Kaderspieler bekommt sein Gehalt plus 10 %.
const verl = zaehle();
let t0 = performance.now();
for (const r of gs.rosters) {
  const p = pruefeZweiJa(gs, { playerId: r.playerId, teamId: r.teamId, gehaltNeu: (r.salary ?? 1) * 1.1, gehaltMarkt: r.salary ?? 1, laufzeit: 3, verlaengerung: true });
  if (p) werte(verl, p);
}
const dauerVerl = performance.now() - t0;
zeige("Verlängerung", verl);

// Wechsel: jeder Kaderspieler an drei feste andere Klubs, Gehalt +15 %.
const wechsel = zaehle();
t0 = performance.now();
gs.rosters.forEach((r, i) => {
  for (const k of [1, 7, 23]) {
    const ziel = gs.teams[(i + k) % gs.teams.length]!;
    if (ziel.teamId === r.teamId) continue;
    const p = pruefeZweiJa(gs, { playerId: r.playerId, teamId: ziel.teamId, gehaltNeu: (r.salary ?? 1) * 1.15, gehaltMarkt: r.salary ?? 1, abloese: 5, laufzeit: 3 });
    if (p) werte(wechsel, p);
  }
});
const dauerWechsel = performance.now() - t0;
zeige("Wechsel", wechsel);
console.log(`Zeit: ${(dauerVerl / verl.n).toFixed(3)} ms je Verlängerung, ${(dauerWechsel / wechsel.n).toFixed(3)} ms je Wechsel; Heap ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB`);
