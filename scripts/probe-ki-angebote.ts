/**
 * PROBE KI-ANGEBOTE (V3, 21.12.): kleine Probe, keine Messung. Stempelt die Regeln im Speicher auf neu, rechnet am Abbild die Gebote der KI-Teams (KB1a/KB1b),
 * legt daraus Angebote an, laesst die Verkaeufer-KI und die KI als Kaeufer antworten und fuehrt im offenen Mittel-Fenster aus. Druckt Gebote, Angebote nach Status
 * und Grund, die Wechsel von Team zu Team samt Kassen. SCHREIBT in den Spielstand: IMMER auf die KOPIE zeigen.
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/probe.sqlite npx tsx scripts/probe-ki-angebote.ts
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { aktualisiereKaeuferGebote } from "@/lib/ai/kaeufer-gebot";
import { legeKiAngeboteAn } from "@/lib/ai/ki-angebote";
import type { GameState } from "@/lib/data/olyDataTypes";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

if (!process.env.OLY_APP_SQLITE_PATH?.startsWith("/tmp/")) throw new Error("OLY_APP_SQLITE_PATH muss auf eine Wegwerf-Kopie unter /tmp zeigen");
const persistence = createPersistenceService();
const save = persistence.getActiveSave();
if (!save) throw new Error("Kein Spielstand");
const ab = (g: GameState, extra: Record<string, unknown> = {}) => ({ seasonId: g.season.id, wechsel: [{ ab: null, format: "neu" as const }], ...extra });
let gs: GameState = save.gameState;
const mitte = mittelSpieltagNummer(gs)!;
const ziel = gs.season.matchdayIds[mitte]!;
gs = {
  ...gs,
  season: { ...gs.season, currentMatchday: mitte + 1 },
  matchdayState: { ...gs.matchdayState, matchdayId: ziel, status: "planning" },
  seasonState: {
    ...gs.seasonState,
    verhandlungRegel: ab(gs),
    angebotVorgang: ab(gs),
    transferImmer: ab(gs),
    transferMitte: ab(gs),
    transferWechsel: ab(gs),
    kaeuferGebot: ab(gs),
    kaeuferVerfuegbarkeit: ab(gs),
    kiAngebote: ab(gs, { ursprung: "neu" }),
  },
} as GameState;
const r2 = (v: number) => Math.round(v * 100) / 100;
const t0 = Date.now();
gs = aktualisiereKaeuferGebote(gs, save.saveId);
const gebote = gs.seasonState.kiGebote?.gebote ?? [];
console.log(`${save.saveId} | ${gs.season.id} Spieltag ${gs.season.currentMatchday} | Gebote ${gebote.length} von ${new Set(gebote.map((g) => g.teamId)).size} Teams (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
const angelegt = legeKiAngeboteAn(gs);
gs = angelegt.gameState;
console.log(`Angebote angelegt: ${angelegt.angelegt}; ausgelassen: ${JSON.stringify(angelegt.ausgelassen)}`);
const kassenVorher = new Map(gs.teams.map((t) => [t.teamId, t.cash] as const));
persistence.saveSingleplayerState(save.saveId, gs, { status: save.status });
const ausf = fuehreAngeboteAus({ saveId: save.saveId, persistence, abschluss: true });
const nachher = persistence.getSaveById(save.saveId)!.gameState;
const status: Record<string, number> = {};
for (const a of nachher.seasonState.angebote ?? []) status[`${a.status}${a.grund ? `:${a.grund}` : ""}`] = (status[`${a.status}${a.grund ? `:${a.grund}` : ""}`] ?? 0) + 1;
console.log(`Nach Antwort und Fenster: ${JSON.stringify(status)}`);
console.log(`Ausfuehrungen: ${ausf.filter((e) => e.ergebnis === "ausgefuehrt").length} ausgefuehrt, ${ausf.filter((e) => e.ergebnis === "gescheitert").length} gescheitert`);
for (const e of ausf.slice(0, 12)) {
  const a = (nachher.seasonState.angebote ?? []).find((x) => x.id === e.angebotId)!;
  console.log(`  ${a.verkaeuferTeamId} -> ${a.kaeuferTeamId} ${a.playerId} ${a.betrag} (Gebot ${r2(gebote.find((g) => g.teamId === a.kaeuferTeamId && g.playerId === a.playerId)?.richtpreis ?? 0)} Richtpreis): ${e.ergebnis} ${e.grund ?? ""}`);
}
const summeV = [...kassenVorher.values()].reduce((x, y) => x + y, 0);
const summeN = nachher.teams.reduce((x, t) => x + t.cash, 0);
console.log(`Summe aller Kassen: ${r2(summeV)} -> ${r2(summeN)} (Differenz ${r2(summeN - summeV)}, Verkaufsabzuege)`);
