/**
 * PROBE KI-ANGEBOTE (V3, 21.12.): kleine Probe, keine Messung. Stempelt im Speicher die Regeln auf neu, setzt den Spielstand auf den Spieltag nach der Saisonmitte (Fenster offen),
 * rechnet die Gebote der KI-Teams (`aktualisiereKaeuferGebote`), legt daraus Angebote an (`fuehreKiAngeboteAus`), laesst die Verkaeufer antworten und fuehrt im Fenster aus (`fuehreAngeboteAus`).
 * Druckt Gebote, Angebote nach Status, ausgefuehrte Wechsel, Kassen und Kader. SCHREIBT in den Spielstand: IMMER auf die KOPIE zeigen.
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/probe.sqlite npx tsx scripts/probe-ki-angebote.ts
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

process.env.OLY_VERHANDLUNG = "neu";
process.env.OLY_KAEUFER_GEBOT = "neu";
process.env.OLY_KAEUFER_VERFUEGBARKEIT = "neu";

import { aktualisiereKaeuferGebote } from "@/lib/ai/kaeufer-gebot";
import type { GameState } from "@/lib/data/olyDataTypes";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { fuehreKiAngeboteAus } from "@/lib/market/ki-angebote";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleAngebotVorgang } from "@/lib/resolve/angebot-vorgang";
import { stempleKaeuferGebot } from "@/lib/resolve/kaeufer-gebot";
import { stempleKaeuferVerfuegbarkeit } from "@/lib/resolve/kaeufer-verfuegbarkeit";
import { stempleTransferImmer } from "@/lib/resolve/transfer-immer";
import { stempleTransferMitte } from "@/lib/resolve/transfer-mitte";
import { stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const persistence = createPersistenceService();
const save = persistence.getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const r2 = (v: number) => Math.round(v * 100) / 100;
const stempelNeu = (g: GameState) => ({ seasonId: g.season.id, wechsel: [{ ab: null, format: "neu" as const }] });
let gs: GameState = stempleKaeuferVerfuegbarkeit(stempleKaeuferGebot(stempleAngebotVorgang(stempleVerhandlungRegel(stempleTransferImmer(stempleTransferWechsel(stempleTransferMitte(save.gameState)))))));
const ab = stempelNeu(gs);
gs = {
  ...gs,
  seasonState: { ...gs.seasonState, verhandlungRegel: ab, angebotVorgang: ab, transferImmer: ab, transferMitte: ab, transferWechsel: ab, kaeuferGebot: ab, kaeuferVerfuegbarkeit: ab, kiAngebote: { ...ab, ursprung: "neu" } },
};
const mitte = mittelSpieltagNummer(gs)!;
const ziel = gs.season.matchdayIds[mitte];
gs = { ...gs, season: { ...gs.season, currentMatchday: mitte + 1 }, matchdayState: { ...gs.matchdayState, matchdayId: ziel, status: "planning" } };
console.log(`Spielstand ${save.saveId} | ${gs.season.id} | Teams ${gs.teams.length} | Fenster nach Spieltag ${mitte}`);
let t0 = Date.now();
gs = aktualisiereKaeuferGebote(gs, save.saveId);
const gebote = gs.seasonState.kiGebote?.gebote ?? [];
console.log(`Gebote der KI: ${gebote.length} von ${new Set(gebote.map((g) => g.teamId)).size} Teams (${r2((Date.now() - t0) / 1000)} s)`);
persistence.saveSingleplayerState(save.saveId, gs, { status: save.status });
const vor = Object.fromEntries(gs.teams.map((t) => [t.teamId, t.cash]));
const kaderVor = Object.fromEntries(gs.teams.map((t) => [t.teamId, gs.rosters.filter((r) => r.teamId === t.teamId).length]));
t0 = Date.now();
const bericht = fuehreKiAngeboteAus({ saveId: save.saveId, persistence });
console.log(`KI-Angebote angelegt: ${bericht.angelegt}, uebersprungen: ${JSON.stringify(bericht.uebersprungen)} (${r2((Date.now() - t0) / 1000)} s)`);
t0 = Date.now();
const erg = fuehreAngeboteAus({ saveId: save.saveId, persistence, abschluss: true });
const nach = persistence.getSaveById(save.saveId)!.gameState;
const z: Record<string, number> = {};
for (const a of nach.seasonState.angebote ?? []) z[a.status] = (z[a.status] ?? 0) + 1;
console.log(`Antwort und Fenster ${r2((Date.now() - t0) / 1000)} s: ${erg.filter((e) => e.ergebnis === "ausgefuehrt").length} ausgefuehrt, ${erg.filter((e) => e.ergebnis === "gescheitert").length} gescheitert`);
console.log("Status:", JSON.stringify(z));
const gruende: Record<string, number> = {};
for (const a of nach.seasonState.angebote ?? []) if (a.grund) gruende[a.grund] = (gruende[a.grund] ?? 0) + 1;
console.log("Gruende:", JSON.stringify(gruende));
const verh = nach.seasonState.verhandlungsZaehler;
console.log("Verhandlungszaehler:", JSON.stringify(verh ?? null));
for (const a of (nach.seasonState.angebote ?? []).slice(0, 12)) {
  console.log(`   ${a.anbieterart} ${a.kaeuferTeamId}→${a.verkaeuferTeamId} ${a.playerId} ${a.betrag} ${a.status}${a.gegenBetrag ? " gegen " + a.gegenBetrag : ""}${a.grund ? " (" + a.grund + ")" : ""}`);
}
const summeVor = Object.values(vor).reduce((a, b) => a + b, 0);
const summeNach = nach.teams.reduce((a, t) => a + t.cash, 0);
const kaderAbw = nach.teams.filter((t) => nach.rosters.filter((r) => r.teamId === t.teamId).length !== kaderVor[t.teamId]).length;
console.log(`Summe aller Kassen ${r2(summeVor)} → ${r2(summeNach)} (Differenz ${r2(summeNach - summeVor)}); Teams mit anderem Kader: ${kaderAbw}`);
