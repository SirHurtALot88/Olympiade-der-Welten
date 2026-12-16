/**
 * MESSUNG (13.12.): Was gaebe der Kassensturz dem aktuellen Spielstand? Rechnet mit `rechneKassensturz` (dieselbe Funktion wie Buchung und Vorschau)
 * fuer alle Teams des Abbilds den naechsten Termin (mit der erwarteten Spieltag-Buchung bis dahin) und die folgenden Termine der Saison.
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/messe-baufreigabe-abbild.ts
 * Schreibt nichts (Stempel nur im Speicher, ab dem naechsten Spieltag).
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { kassensturzSpieltage, rechneKassensturz } from "@/lib/finance/vorstand-baufreigabe-kassensturz";
import { summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { stempleVorstandBaufreigabe } from "@/lib/resolve/vorstand-baufreigabe";

const save = createPersistenceService().getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const gs: GameState = stempleVorstandBaufreigabe(save.gameState);
const n = gs.season.matchdayIds?.length ?? 0;
console.log(`Spielstand ${save.saveId} | ${gs.season.id} | ${n} Spieltage | Teams ${gs.teams.length}`);
const stat = (werte: number[]) => {
  const s = [...werte].sort((a, b) => a - b);
  return { min: s[0] ?? 0, mitte: s[Math.floor(s.length / 2)] ?? 0, max: s[s.length - 1] ?? 0, summe: s.reduce((x, y) => x + y, 0) };
};
const r1 = (v: number) => Math.round(v * 10) / 10;
const k0 = summeSpieltagBuchungen(gs, gs.teams[0]!.teamId).anzahl;
console.log(`Gebuchte Spieltage: ${k0}`);
let schon = new Map<string, number>(gs.teams.map((t) => [t.teamId, 0]));
for (const tag of kassensturzSpieltage(n)) {
  if (tag < k0) continue;
  const zusatz = tag - k0;
  const zeilen = gs.teams.map((t) => ({ t, e: rechneKassensturz(gs, t.teamId, { zusatzSpieltage: zusatz }) }));
  const betraege = zeilen.map((z) => z.e.betrag);
  const mitFreigabe = zeilen.filter((z) => z.e.betrag > 0).length;
  const gruende = new Map<string, number>();
  for (const z of zeilen) if (z.e.betrag === 0) gruende.set(z.e.grund.slice(0, 60), (gruende.get(z.e.grund.slice(0, 60)) ?? 0) + 1);
  const st = stat(betraege);
  console.log(`Nach Spieltag ${tag}: ${mitFreigabe}/${zeilen.length} Teams im Plus mit Freigabe | je Team min ${r1(st.min)} Mitte ${r1(st.mitte)} max ${r1(st.max)} C | Liga-Summe ${r1(st.summe)} C`);
  for (const [g, c] of gruende) console.log(`   ohne Freigabe (${c}): ${g}`);
  const anteil = zeilen.map((z) => (z.e.erwirtschaftet > 0 ? z.e.betrag / z.e.erwirtschaftet : 0));
  console.log(`   Freigabe als Anteil am Erwirtschafteten: Mitte ${r1(stat(anteil).mitte * 100)} %`);
  // Die Anspruchs-Rechnung ist kumulativ (Quote x min(E, S)): der Stand nach dem letzten Termin ist die Saison-Summe.
  schon = new Map(zeilen.map((z) => [z.t.teamId, z.e.anspruch]));
}
const saison = [...schon.values()];
const st = stat(saison);
console.log(`Baufreigabe ueber die Saison (Anspruch nach dem letzten Termin, in diesem Spielstand ohne den schon vergangenen Termin 5): min ${r1(st.min)} Mitte ${r1(st.mitte)} max ${r1(st.max)} C, Liga-Summe ${r1(st.summe)} C`);
const gesamtKasse = gs.teams.reduce((x, t) => x + (t.cash ?? 0), 0);
console.log(`Kasse aller Teams jetzt: ${r1(gesamtKasse)} C`);
