/**
 * PROBE VERKAEUFER_WICHTIGKEIT (22.12.): EIN Transferfenster zur Saisonmitte auf einer KOPIE des Spielstands (wie `probe-mehr-wechsel.ts`), einmal ohne und einmal mit der Regel.
 * Zaehlt je Wichtigkeit des Spielers (vor dem Fenster gerechnet), wie viele Angebote an KI-Klubs angenommen werden, und wie viele Wechsel entstehen. Keine Saisonmessung.
 * SCHREIBT in den Spielstand: IMMER auf eine Kopie zeigen.
 * Nutzung: OLY_LIGA_FORMAT=40 OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/probe-verkaeufer-wichtigkeit.ts --regel neu
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { aktualisiereKaeuferGebote } from "@/lib/ai/kaeufer-gebot";
import { fuehreNachrueckRunden } from "@/lib/ai/mehr-wechsel-runden";
import type { GameState } from "@/lib/data/olyDataTypes";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { wichtigkeitFuer } from "@/lib/market/spieler-wichtigkeit";
import { fuehreKiAngeboteAus } from "@/lib/market/ki-angebote";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { fuehreVerkaufsVormerkungenAus } from "@/lib/market/verkauf-vormerkung";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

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
  // Beide Laeufe mit MEHR_WECHSEL; nur die Regel wechselt. Die Angebote des Stands werden geleert, sonst zaehlen alte mit.
  seasonState: {
    ...gs.seasonState,
    matchdayResults: bleibt,
    angebote: [],
    mehrWechsel: { ...stempel, wechsel: [{ ab: null, format: "neu" }] },
    gehaltPuffer: { ...stempel, wechsel: [{ ab: null, format: "neu" }] },
    verkaeuferWichtigkeit: stempel,
  },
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

// Je Wichtigkeit (vor dem Fenster): wie viele Angebote an Klubs hat der Verkaeufer angenommen?
const je: Record<string, { angebote: number; angenommen: number; vollzogen: number; aufschlag: number }> = {};
for (const a of ende.seasonState.angebote ?? []) {
  if (a.seasonId !== ende.season.id) continue;
  const w = wichtigkeitFuer(gs, { verkaeuferTeamId: a.verkaeuferTeamId, playerId: a.playerId });
  const z = (je[w?.stufe ?? "ohne"] ??= { angebote: 0, angenommen: 0, vollzogen: 0, aufschlag: 0 });
  z.angebote += 1;
  if (a.status === "angenommen" || a.status === "ausgefuehrt" || a.status === "gescheitert") z.angenommen += 1;
  if (a.status === "ausgefuehrt") z.vollzogen += 1;
}
const summe = Object.values(je).reduce((s, z) => ({ angebote: s.angebote + z.angebote, angenommen: s.angenommen + z.angenommen }), { angebote: 0, angenommen: 0 });
for (const stufe of ["leistungstraeger", "stamm", "rotation", "ergaenzung", "ohne"]) {
  const z = je[stufe];
  if (z) console.log(`${stufe.padEnd(16)} Angebote ${z.angebote}, angenommen ${z.angenommen} (${Math.round((100 * z.angenommen) / z.angebote)} %), vollzogen ${z.vollzogen}`);
}
console.log(`QUOTE Klub-Angebote: ${summe.angenommen} von ${summe.angebote} angenommen (${Math.round((100 * summe.angenommen) / Math.max(1, summe.angebote))} %)`);
