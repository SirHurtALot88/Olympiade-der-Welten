/**
 * PROBE KB1a (19.12.): die Gebote der KI-Teams am Abbild, ohne etwas zu schreiben. Rechnet `berechneKaeuferGebote` (dieselbe Funktion wie der
 * Abschluss-Hook) im Speicher mit den Stempeln verhandlungRegel und kaeuferGebot auf neu und druckt Zahl der Gebote, Ablöse ÷ Marktwert,
 * Gebot ÷ Richtpreis, Verteilung nach Marktwert-Stufe, Wettstreit und Kaufbudget-Nutzung.
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/probe-kaeufer-gebot.ts   (immer auf die KOPIE zeigen, schreibt nichts)
 * Schalter: --wissen-min 0.75 (Wissensgrad mindestens so hoch, wie das Schnellmodell annahm).
 * Zielbänder (Konzept 8c): Ø Gebot ÷ Richtpreis 1,05 bis 1,20, Ø ÷ MW unter 1,3, Mittelfeld (Stufen 3 bis 6) 90 % zwischen 0,6 und 1,5 × MW.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { berechneKaeuferGebote } from "@/lib/ai/kaeufer-gebot";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleKaeuferGebot } from "@/lib/resolve/kaeufer-gebot";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

process.env.OLY_VERHANDLUNG = "neu";
process.env.OLY_KAEUFER_GEBOT = "neu";
const args = process.argv.slice(2);
const wertNach = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : null;
};
const wissensgradMin = wertNach("--wissen-min") ?? 0;
const save = createPersistenceService().getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const gs: GameState = stempleKaeuferGebot(stempleVerhandlungRegel(save.gameState));
const r2 = (v: number) => Math.round(v * 100) / 100;
const mittel = (liste: number[]) => (liste.length ? liste.reduce((a, b) => a + b, 0) / liste.length : 0);
const median = (liste: number[]) => {
  const s = [...liste].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
};
console.log(`Spielstand ${save.saveId} | ${gs.season.id} | Teams ${gs.teams.length} | gewertete Spieltage ${gs.seasonState.matchdayResults?.length ?? 0}`);
const t0 = Date.now();
const e = berechneKaeuferGebote(gs, { saveId: save.saveId, wissensgradMin });
const dauer = (Date.now() - t0) / 1000;
const g = e.gebote;
console.log(`Rechenzeit ${r2(dauer)} s | geprüfte Ziele ${e.geprueft} | Gebote ${g.length} | im Wettstreit unterlegen ${e.verloren}`);
if (g.length === 0) process.exit(0);
const jeTeam = new Map<string, number>();
for (const x of g) jeTeam.set(x.teamId, (jeTeam.get(x.teamId) ?? 0) + 1);
console.log(`Teams mit Geboten ${jeTeam.size}, höchstens ${Math.max(...jeTeam.values())} je Team, Wettstreit (Mitbieter > 0): ${g.filter((x) => x.mitbieter > 0).length}`);
const abMw = g.map((x) => x.betrag / x.marktwert);
const abRp = g.map((x) => x.betrag / x.richtpreis);
const rpMw = g.map((x) => x.richtpreis / x.marktwert);
console.log(`Richtpreis ÷ MW: Ø ${r2(mittel(rpMw))}, Median ${r2(median(rpMw))}`);
console.log(`Gebot ÷ MW: Ø ${r2(mittel(abMw))}, Median ${r2(median(abMw))}, max ${r2(Math.max(...abMw))}`);
console.log(`Gebot ÷ Richtpreis: Ø ${r2(mittel(abRp))}, Median ${r2(median(abRp))}, max ${r2(Math.max(...abRp))}`);
console.log(`Gebot ÷ ZB: Ø ${r2(mittel(g.map((x) => x.betrag / x.zahlungsbereitschaft)))} | Wissensgrad Ø ${r2(mittel(g.map((x) => x.wissensgrad)))}`);
const stufen = [...new Set(g.map((x) => x.stufe ?? 0))].sort((a, b) => a - b);
console.log("Nach Marktwert-Stufe:");
for (const s of stufen) {
  const z = g.filter((x) => (x.stufe ?? 0) === s);
  console.log(`  Stufe ${s}: ${z.length} Gebote, Gebot ÷ MW Ø ${r2(mittel(z.map((x) => x.betrag / x.marktwert)))} (max ${r2(Math.max(...z.map((x) => x.betrag / x.marktwert)))}), Ø MW ${r2(mittel(z.map((x) => x.marktwert)))} C`);
}
const mitteGebote = g.filter((x) => (x.stufe ?? 0) >= 3 && (x.stufe ?? 0) <= 6);
if (mitteGebote.length) {
  const imBand = mitteGebote.filter((x) => x.betrag / x.marktwert >= 0.6 && x.betrag / x.marktwert <= 1.5).length;
  console.log(`Mittelfeld (Stufen 3 bis 6): ${imBand}/${mitteGebote.length} im Band 0,6 bis 1,5 × MW (${Math.round((100 * imBand) / mitteGebote.length)} %)`);
}
const ueberDeckel = g.filter((x) => x.betrag > x.marktwert * 2.5 + 1e-6).length;
console.log(`Gebote über 2,5 × MW: ${ueberDeckel}`);
const kasse = new Map(gs.teams.map((t) => [t.teamId, t.cash ?? 0]));
const summeJeTeam = new Map<string, number>();
for (const x of g) summeJeTeam.set(x.teamId, (summeJeTeam.get(x.teamId) ?? 0) + x.betrag);
const ueberKasse = [...summeJeTeam].filter(([id, s]) => s > (kasse.get(id) ?? 0) + 1e-6).length;
console.log(`Teams, deren Gebote die Kasse übersteigen: ${ueberKasse} (muss 0 sein)`);
console.log(`Summe aller Gebote ${r2(g.reduce((a, x) => a + x.betrag, 0))} C, Summe Marktwerte ${r2(g.reduce((a, x) => a + x.marktwert, 0))} C`);
