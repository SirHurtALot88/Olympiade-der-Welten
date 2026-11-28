/**
 * MESSLAUF: LAUFZEIT-FORDERUNG UEBER EINEN SAISONWECHSEL (Chris 28.11., docs/design/verhandlungsfenster-laufzeit-28-11.md Abschnitt 4).
 *
 * Reine Messung auf einer WEGWERF-SQLite (Kopie!). Ausgangspunkt ist ein Spielstand nach den 20 Spieltagen von Saison 1 mit 32 KI-Teams
 * von Anfang an, angelegt mit
 *
 *   OLY_APP_SQLITE_PATH=/tmp/basis.sqlite npx tsx scripts/miss-teamfinanzen-saison.ts --seasons 2 --stop-after spieltage --keep --out /tmp/basis.json
 *
 * Paarweise: dieselbe Basis zweimal kopieren, einmal `--stempel aus` mit `OLY_LAUFZEIT_FORDERUNG=aus` (alte Regel, auch Saison 2), einmal
 * `--stempel an` (die laufende Saison bekommt den Stempel `laufzeitForderung: neu` wie ein neues Spiel). Dann derselbe Weg wie im Spiel:
 * Saisonabschluss → Saisonende-Kette (KI-Verlaengerungen und Abgaenge) → Saisonwechsel → KI-Lauf im Transferfenster.
 *
 *   cp basis.sqlite a.sqlite; OLY_LAUFZEIT_FORDERUNG=aus OLY_APP_SQLITE_PATH=a.sqlite npx tsx scripts/miss-laufzeit-forderung.ts --save <id> --stempel aus --out a.json
 *   cp basis.sqlite b.sqlite; OLY_APP_SQLITE_PATH=b.sqlite npx tsx scripts/miss-laufzeit-forderung.ts --save <id> --stempel an --out b.json
 *
 * Gemessen: Laufzeiten aller neuen Vertraege (Verlaengerungen und Kaeufe), ihre Lage zum Fenster des Spielers (im Fenster / Aufschlag
 * darunter / Aufschlag darueber / abgelehnt), Abgaenge wegen der Laufzeit-Forderung, Gehaltssumme der Liga vor und nach.
 */
import fs from "node:fs";

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { fuehreKiPreseasonLaufAus } from "@/lib/ai/ai-preseason-background-service";
import { bewerteLaufzeit, laufzeitFenster } from "@/lib/contracts/laufzeit-forderung";
import { laufzeitFestigkeitFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { buildPlayerContractPreference } from "@/lib/market/contract-negotiation-preview";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { advanceSeasonTransitionStep } from "@/lib/season/season-transition-service";
import { runLocalSeasonCompletion, SEASON_COMPLETION_CONFIRM_TOKEN } from "@/lib/season/season-completion-service";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}
const SAVE = arg("save", "");
const OUT = arg("out", "");
const STEMPEL = arg("stempel", "an") as "an" | "aus";
const t0 = Date.now();
const log = (msg: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(5)}s] ${msg}`);
const r2 = (v: number) => Math.round(v * 100) / 100;

const gehaltSumme = (gs: GameState) => r2(gs.rosters.reduce((s, r) => s + Math.max(0, r.salary ?? 0), 0));

/** Lage einer Laufzeit zum Fenster des Spielers (immer mit der neuen Regel gerechnet, auch im Lauf „aus“: so sieht man, was sie aendert). */
function lage(gs: GameState, teamId: string, playerId: string, laufzeit: number) {
  const player = gs.players.find((p) => p.id === playerId);
  if (!player) return null;
  const pref = buildPlayerContractPreference(player, getTeamStrategyProfile(gs, teamId));
  if (!pref) return null;
  const entry = gs.rosters.find((r) => r.playerId === playerId) ?? null;
  const b = bewerteLaufzeit(laufzeitFenster(pref, laufzeitFestigkeitFuer(gs, player, entry)), laufzeit);
  return b.abgelehnt ? "abgelehnt" : b.unter > 0 ? "unter" : b.ueber > 0 ? "ueber" : "im_fenster";
}

async function main() {
  if (!process.env.OLY_APP_SQLITE_PATH || !SAVE) throw new Error("OLY_APP_SQLITE_PATH (Kopie!) und --save setzen.");
  const persistence = createPersistenceService();
  const get = () => persistence.getSaveById(SAVE)!;
  const g0 = get().gameState;
  const regeln = g0.seasonState.wirtschaftsRegeln;
  if (!regeln || regeln.seasonId !== g0.seasonState.seasonId) throw new Error("Basis ohne gueltigen Wirtschafts-Stempel");
  persistence.saveSingleplayerState(SAVE, {
    ...g0,
    seasonState: { ...g0.seasonState, wirtschaftsRegeln: { ...regeln, laufzeitForderung: STEMPEL === "an" ? "neu" : "alt" } },
  });
  const start = get().gameState;
  const sid1 = start.season.id;
  const vorher = { gehalt: gehaltSumme(start), vertraege: start.rosters.length };
  const evVorher = new Set((start.seasonState.contractEvents ?? []).map((e) => e.eventId));
  const kaderVorher = new Set(start.rosters.map((r) => `${r.teamId}|${r.playerId}`));
  log(`${STEMPEL}: Start ${SAVE} ${sid1}, Gehalt Liga ${vorher.gehalt}, Vertraege ${vorher.vertraege}`);

  const comp = await runLocalSeasonCompletion(
    { saveId: SAVE, seasonId: sid1, source: "sqlite", execute: true, dryRun: false, confirmToken: SEASON_COMPLETION_CONFIRM_TOKEN },
    persistence,
  );
  log(`Saisonabschluss ok=${comp.ok} applied=${comp.applied}`);
  for (let hop = 1; hop <= 12; hop += 1) {
    const aktuell = get();
    if (!isSeasonEndPhase(aktuell.gameState.gamePhase)) break;
    const erg = await advanceSeasonTransitionStep(aktuell, persistence);
    if (!erg.applied) {
      log(`Kette haelt: ${erg.blockingReasons.join(",")}`);
      break;
    }
  }
  const nachKette = get().gameState;
  const { applyPreSeasonNextSeasonSetupLightweight, buildPreSeasonNextSeasonSetupToken } = await import("@/lib/season/preseason-workflow-service");
  const tok = buildPreSeasonNextSeasonSetupToken(get()).confirmToken;
  const wechsel = applyPreSeasonNextSeasonSetupLightweight(get(), tok, persistence);
  log(`Saisonwechsel applied=${wechsel.applied}`);
  const nachWechsel = get().gameState;
  const sid2 = nachWechsel.season.id;
  log(`Stempel S2: laufzeitForderung=${nachWechsel.seasonState.wirtschaftsRegeln?.laufzeitForderung ?? "-"}`);
  const lauf = await fuehreKiPreseasonLaufAus({ saveId: SAVE, seasonId: sid2, scope: { room: null, participant: null, activeOwnerId: null }, persistence });
  log(`KI-Lauf ${lauf.body.run?.status} Kaeufe=${lauf.body.run?.transferBuysApplied}`);
  const ende = get().gameState;

  const events = (ende.seasonState.contractEvents ?? []).filter((e) => !evVorher.has(e.eventId));
  const verlaengert = events.filter((e) => e.eventType === "contract_renewed");
  const abgaenge = events.filter((e) => e.eventType !== "contract_renewed");
  const gruende: Record<string, number> = {};
  for (const e of abgaenge) gruende[e.decisionReason ?? "-"] = (gruende[e.decisionReason ?? "-"] ?? 0) + 1;
  const kaeufe = ende.rosters.filter((r) => !kaderVorher.has(`${r.teamId}|${r.playerId}`));

  const verteilung = (laengen: number[]) => {
    const n = laengen.length;
    const je = [1, 2, 3, 4, 5].map((l) => laengen.filter((x) => x === l).length);
    return { n, anteile: je.map((x) => (n > 0 ? r2((x / n) * 100) : 0)), mittel: n > 0 ? r2(laengen.reduce((a, b) => a + b, 0) / n) : 0 };
  };
  const lagen: Record<string, number> = {};
  for (const e of verlaengert) {
    const l = lage(nachKette, e.teamId, e.playerId, e.newLength ?? 1) ?? "?";
    lagen[`verl_${l}`] = (lagen[`verl_${l}`] ?? 0) + 1;
  }
  for (const r of kaeufe) {
    const l = lage(ende, r.teamId, r.playerId, r.contractLength ?? 1) ?? "?";
    lagen[`kauf_${l}`] = (lagen[`kauf_${l}`] ?? 0) + 1;
  }
  const ergebnis = {
    stempel: STEMPEL,
    saveId: SAVE,
    vorher,
    nachKette: { gehalt: gehaltSumme(nachKette), vertraege: nachKette.rosters.length },
    nachher: { gehalt: gehaltSumme(ende), vertraege: ende.rosters.length },
    verlaengerungen: { ...verteilung(verlaengert.map((e) => e.newLength ?? 1)), gehalt: r2(verlaengert.reduce((s, e) => s + (e.newSalary ?? 0), 0)), gehaltAlt: r2(verlaengert.reduce((s, e) => s + (e.oldSalary ?? 0), 0)) },
    kaeufe: { ...verteilung(kaeufe.map((r) => r.contractLength ?? 1)), gehalt: r2(kaeufe.reduce((s, r) => s + (r.salary ?? 0), 0)) },
    abgaenge: { n: abgaenge.length, gruende },
    lagen,
    kaderMin: Math.min(...ende.teams.map((t) => ende.rosters.filter((r) => r.teamId === t.teamId).length)),
    laufzeitSekunden: Math.round((Date.now() - t0) / 1000),
  };
  console.log(JSON.stringify(ergebnis, null, 1));
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(ergebnis, null, 1));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
