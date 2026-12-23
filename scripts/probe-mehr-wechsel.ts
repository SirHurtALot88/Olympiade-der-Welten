/**
 * PROBE MEHR_WECHSEL (22.12.): EIN Transferfenster zur Saisonmitte auf einer KOPIE des Spielstands, keine Saisonmessung. Stellt den Spielstand auf den Spieltag nach der Mitte,
 * rechnet Gebote, Angebote, Wechsel und Nachrueck-Runden unserer KI-Klubs und eine Handelsrunde im Ausland. `--regel alt|neu` (Stempel `mehrWechsel` und `gehaltPuffer`).
 * SCHREIBT in den Spielstand: IMMER auf eine Kopie zeigen.
 * Nutzung: OLY_LIGA_FORMAT=40 OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/probe-mehr-wechsel.ts --regel neu
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { aktualisiereKaeuferGebote } from "@/lib/ai/kaeufer-gebot";
import { fuehreNachrueckRunden } from "@/lib/ai/mehr-wechsel-runden";
import type { GameState } from "@/lib/data/olyDataTypes";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { fuehreKiAngeboteAus } from "@/lib/market/ki-angebote";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { fuehreVerkaufsVormerkungenAus } from "@/lib/market/verkauf-vormerkung";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { fuehreAuslandsAngeboteAus } from "@/lib/schatten/auslands-angebote";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

const regel = process.argv.includes("alt") ? "alt" : "neu";
const persistence = createPersistenceService();
const save = persistence.getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const mitte = mittelSpieltagNummer(save.gameState)!;
let gs: GameState = save.gameState;
const stempel = { seasonId: gs.season.id, wechsel: [{ ab: null, format: regel as "alt" | "neu" }], ursprung: "neu" as const };
const bleibt = (gs.seasonState.matchdayResults ?? []).filter((r) => !(r.seasonId === gs.season.id && gs.season.matchdayIds.indexOf(r.matchdayId) >= mitte));
gs = {
  ...gs,
  gamePhase: "season_active",
  season: { ...gs.season, currentMatchday: mitte + 1 },
  matchdayState: { ...gs.matchdayState, matchdayId: gs.season.matchdayIds[mitte]!, status: "planning" },
  seasonState: { ...gs.seasonState, matchdayResults: bleibt, mehrWechsel: stempel, gehaltPuffer: stempel },
};
persistence.saveSingleplayerState(save.saveId, gs, { status: save.status });
const stand = () => persistence.getSaveById(save.saveId)!.gameState;
const kaderVor = new Map(gs.teams.map((t) => [t.teamId, gs.rosters.filter((r) => r.teamId === t.teamId).length]));
const historieVor = new Set((gs.transferHistory ?? []).map((e) => e.id));
const sek = (t: number) => Math.round((Date.now() - t) / 100) / 10;
const input = { saveId: save.saveId, persistence };
console.log(`Spielstand ${save.saveId} | ${gs.season.id} | Teams ${gs.teams.length} | Fenster nach Spieltag ${mitte} | Regel ${regel}`);

let t0 = Date.now();
fuehreVerkaufsVormerkungenAus(input);
console.log(`Vormerkungen und Vermittler: ${sek(t0)} s`);
t0 = Date.now();
persistence.saveSingleplayerState(save.saveId, aktualisiereKaeuferGebote(stand(), save.saveId), { status: save.status });
const gebote = stand().seasonState.kiGebote?.gebote ?? [];
console.log(`Gebote: ${gebote.length} von ${new Set(gebote.map((g) => g.teamId)).size} Klubs, ueber Wert ${gebote.filter((g) => g.ueberWert).length}, mit Abgang ${gebote.filter((g) => g.tauschAbgangPlayerId).length} (${sek(t0)} s)`);
t0 = Date.now();
fuehreKiAngeboteAus(input);
legeKiAngeboteImAbschluss(input);
const erste = fuehreAngeboteAus({ ...input, abschluss: true });
console.log(`Erste Runde: ${erste.filter((e) => e.ergebnis === "ausgefuehrt").length} Wechsel, ${erste.filter((e) => e.ergebnis !== "ausgefuehrt").length} gescheitert (${sek(t0)} s)`);
t0 = Date.now();
const nach = fuehreNachrueckRunden(input);
console.log(`Nachruecken: ${nach.filter((e) => e.ergebnis === "ausgefuehrt").length} Wechsel, ${nach.filter((e) => e.ergebnis !== "ausgefuehrt").length} gescheitert (${sek(t0)} s)`);

const ende = stand();
const neu = (ende.transferHistory ?? []).filter((e) => !historieVor.has(e.id));
const zaehl: Record<string, number> = {};
for (const e of neu) zaehl[`${e.source} ${e.transferType}`] = (zaehl[`${e.source} ${e.transferType}`] ?? 0) + 1;
console.log("Neue Buchungen:", JSON.stringify(zaehl));
const direkt = neu.filter((e) => e.transferType === "buy" && (e.source === "angebot_vorgang" || e.source === "spielervermittler")).length;
const gruende: Record<string, number> = {};
for (const a of ende.seasonState.angebote ?? []) if (a.seasonId === ende.season.id) gruende[`${a.status}:${a.grund ?? "-"}`] = (gruende[`${a.status}:${a.grund ?? "-"}`] ?? 0) + 1;
console.log("Angebote:", JSON.stringify(gruende));
const kader = ende.teams.map((t) => ende.rosters.filter((r) => r.teamId === t.teamId).length);
const unterElf = ende.teams.filter((t) => ende.rosters.filter((r) => r.teamId === t.teamId).length < 11 && (kaderVor.get(t.teamId) ?? 0) >= 11).map((t) => t.teamId);
const kassen = ende.teams.map((t) => t.cash);
console.log(`DIREKTWECHSEL unsere Klubs in diesem Fenster: ${direkt} | Kader ${Math.min(...kader)}-${Math.max(...kader)}, neu unter 11: ${unterElf.join(",") || "keiner"} | Kasse min ${Math.round(Math.min(...kassen) * 10) / 10}, Summe ${Math.round(kassen.reduce((a, b) => a + b, 0))}`);

const kaeufe = neu.filter((e) => e.transferType === "buy" && (e.source === "angebot_vorgang" || e.source === "spielervermittler"));
const jeSpieler = new Map<string, number>();
const jeTeam = new Map<string, number>();
for (const e of kaeufe) {
  jeSpieler.set(e.playerId, (jeSpieler.get(e.playerId) ?? 0) + 1);
  if (e.toTeamId) jeTeam.set(e.toTeamId, (jeTeam.get(e.toTeamId) ?? 0) + 1);
}
console.log(`Spieler mehrfach gewechselt: ${[...jeSpieler.values()].filter((n) => n > 1).length} | Klubs mit Zugang ${jeTeam.size}, meiste Zugaenge je Klub ${Math.max(0, ...jeTeam.values())}`);

// Ausland: eine Handelsrunde wie im Fenster.
if (ende.schattenWelt) {
  const vorher = ende.schattenWelt.handel?.map((h) => h.intern).reduce((a, b) => a + b, 0) ?? 0;
  t0 = Date.now();
  persistence.saveSingleplayerState(save.saveId, { ...ende, schattenWelt: { ...ende.schattenWelt, letzteHandelsrunde: "probe" } }, { status: save.status });
  fuehreAuslandsAngeboteAus(input);
  const w = stand().schattenWelt!;
  const danach = w.handel?.map((h) => h.intern).reduce((a, b) => a + b, 0) ?? 0;
  console.log(`AUSLAND in diesem Fenster: ${danach - vorher} Wechsel unter Klubs, Kader ${Math.min(...w.teams.map((t) => t.spieler.length))}-${Math.max(...w.teams.map((t) => t.spieler.length))}, Klubs ${SCHATTEN_STAMM.length} (${sek(t0)} s)`);
}
