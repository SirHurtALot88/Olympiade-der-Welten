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
import { restSaisonenMitBruchteil } from "@/lib/market/abloese-modell";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { fuehreKiAngeboteAus } from "@/lib/market/ki-angebote";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { fuehreVorvertraegeAus } from "@/lib/market/vorvertrag";
import { fuehreVerkaufsVormerkungenAus } from "@/lib/market/verkauf-vormerkung";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const regel = process.argv[process.argv.indexOf("--regel") + 1] === "alt" ? "alt" : "neu";
// Zusatz KAEUFER_EINSTIEG: `--einstieg alt|neu` (Vorgabe alt), `--wissen` schaltet KI_KLUB_WISSEN dazu.
const einstieg = process.argv[process.argv.indexOf("--einstieg") + 1] === "neu" ? "neu" : "alt";
const wissen = process.argv.includes("--wissen");
// Zusatz NORMALPREIS: `--normal alt|neu` (Vorgabe alt).
const normal = process.argv[process.argv.indexOf("--normal") + 1] === "neu" ? "neu" : "alt";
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
    kaeuferEinstieg: { ...stempel, wechsel: [{ ab: null, format: einstieg as "alt" | "neu" }] },
    normalPreis: { ...stempel, wechsel: [{ ab: null, format: normal as "alt" | "neu" }] },
    kiKlubWissen: wissen ? { ...stempel, wechsel: [{ ab: null, format: "neu" as const }] } : null,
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
// Was wurde wirklich gezahlt, gemessen am Marktwert (vor dem Fenster)?
const median = (werte: number[]) => [...werte].sort((a, b) => a - b)[Math.floor(werte.length / 2)] ?? 0;
const gezahlt: Record<string, number[]> = {};
for (const a of ende.seasonState.angebote ?? []) {
  if (a.seasonId !== ende.season.id || a.status !== "ausgefuehrt") continue;
  const mw = gs.players.find((p) => p.id === a.playerId)?.marketValue ?? 0;
  if (!(mw > 0)) continue;
  const stufe = wichtigkeitFuer(gs, { verkaeuferTeamId: a.verkaeuferTeamId, playerId: a.playerId })?.stufe ?? "ohne";
  (gezahlt[stufe] ??= []).push((a.preis ?? a.betrag) / mw);
  (gezahlt["alle"] ??= []).push((a.preis ?? a.betrag) / mw);
}
for (const [stufe, werte] of Object.entries(gezahlt)) console.log(`GEZAHLT/MW ${stufe.padEnd(16)} n=${werte.length} Median ${median(werte).toFixed(2)} Mittel ${(werte.reduce((s, w) => s + w, 0) / werte.length).toFixed(2)} max ${Math.max(...werte).toFixed(2)}`);

// Gezahlt ÷ laufender Marktwert (vor dem Fenster), getrennt nach Restlaufzeit; dazu die Zahl der Verkaeufe je Gruppe.
const jeRest: Record<string, number[]> = {};
for (const a of ende.seasonState.angebote ?? []) {
  if (a.seasonId !== ende.season.id || a.status !== "ausgefuehrt") continue;
  const spieler = gs.players.find((p) => p.id === a.playerId);
  const eintrag = gs.rosters.find((r) => r.teamId === a.verkaeuferTeamId && r.playerId === a.playerId);
  const mw = marktwertFuer(gs, spieler);
  const rest = eintrag ? restSaisonenMitBruchteil(gs, eintrag) : null;
  if (!(mw > 0) || rest == null) continue;
  const gruppe = rest <= 1 ? "letztesJahr" : rest >= 2 ? "abZwei" : "dazwischen";
  (jeRest[gruppe] ??= []).push((a.preis ?? a.betrag) / mw);
}
for (const [gruppe, werte] of Object.entries(jeRest)) console.log(`GEZAHLT/MW-REST ${gruppe.padEnd(12)} n=${werte.length} Median ${median(werte).toFixed(2)} Mittel ${(werte.reduce((s, w) => s + w, 0) / werte.length).toFixed(2)} Werte ${werte.map((w) => w.toFixed(2)).join(" ")}`);

// VORVERTRAEGE und Kader unter 12; mit `--vorvertrag` laufen die Vorvertrags-Runden der restlichen Spieltage (nur Buchungsmarken, keine Spiele).
const zuKlein = ende.teams.filter((t) => ende.rosters.filter((r) => r.teamId === t.teamId).length < 12).map((t) => t.teamId);
console.log(`KADER unter 12: ${zuKlein.length} ${zuKlein.join(",")}`);
if (process.argv.includes("--vorvertrag")) {
  for (let gespielt = mitte + 1; gespielt < gs.season.matchdayIds.length; gespielt += 1) {
    const jetzt = stand();
    persistence.saveSingleplayerState(save.saveId, {
      ...jetzt,
      gamePhase: "season_active",
      season: { ...jetzt.season, currentMatchday: gespielt + 1 },
      matchdayState: { ...jetzt.matchdayState, matchdayId: jetzt.season.matchdayIds[gespielt]!, status: "planning" },
      seasonState: { ...jetzt.seasonState, matchdayResults: [...bleibt, ...jetzt.season.matchdayIds.slice(mitte, gespielt).map((matchdayId) => ({ seasonId: jetzt.season.id, matchdayId }))] as never },
    }, { status: save.status });
    fuehreVorvertraegeAus(input);
  }
  const vv: Record<string, number> = {};
  for (const v of stand().seasonState.vorvertraege ?? []) if (v.seasonId === gs.season.id) vv[v.status] = (vv[v.status] ?? 0) + 1;
  console.log("VORVERTRAEGE bis Saisonende:", JSON.stringify(vv), "| mit Restlaufzeit 1:", gs.rosters.filter((r) => r.contractLength === 1).length);
}
