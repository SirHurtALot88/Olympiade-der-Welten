/**
 * PROBE KI VORMERKT (19.12.): was die KI-Teams am Abbild vormerken wuerden, ohne etwas zu schreiben. Stempelt kiVormerken/transferImmer/transferMitte/
 * transferWechsel im Speicher auf neu, rechnet `planeKiVormerkungen` mit der echten Kaufvorschau zweimal (zwei Spieltagsabschluesse) und druckt Zahl,
 * Preis ÷ Marktwert, Reservierung je Team und Rechenzeit; danach das Fenster: Konflikte (mehrere Teams, derselbe Spieler).
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/probe.sqlite npx tsx scripts/probe-ki-vormerken.ts   (immer auf die KOPIE zeigen, schreibt nichts)
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { planeKiVormerkungen } from "@/lib/ai/ki-vormerken";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { kiMerklisteFuerTeam } from "@/lib/ai/ki-merkliste-lesen";
import { previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleKiVormerken } from "@/lib/resolve/ki-vormerken";
import { stempleTransferImmer } from "@/lib/resolve/transfer-immer";
import { stempleTransferMitte } from "@/lib/resolve/transfer-mitte";
import { stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";

const save = createPersistenceService().getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const gestempelt = stempleKiVormerken(stempleTransferImmer(stempleTransferWechsel(stempleTransferMitte(save.gameState))));
// Das Abbild steht nach einem gewerteten Spieltag; der Stempel gilt dort erst ab dem naechsten. Fuer die Probe gilt er von Saisonbeginn an.
const ab = { seasonId: gestempelt.season.id, wechsel: [{ ab: null, format: "neu" as const }] };
const gs = { ...gestempelt, seasonState: { ...gestempelt.seasonState, kiVormerken: ab, transferImmer: ab, transferMitte: ab, transferWechsel: ab } };
const r2 = (v: number) => Math.round(v * 100) / 100;
const kiTeams = gs.teams.filter((t) => istKiTeam(gs, t.teamId));
const mitListe = kiTeams.filter((t) => kiMerklisteFuerTeam(gs, t.teamId).some((e) => e.besitzerTeamId == null)).length;
console.log(`Spielstand ${save.saveId} | ${gs.season.id} | Teams ${gs.teams.length}, KI ${kiTeams.length}, davon mit freien Wunschzielen ${mitListe} | gewertete Spieltage ${gs.seasonState.matchdayResults?.length ?? 0} | Phase ${gs.gamePhase}`);
let aufrufe = 0;
const preisFuer = (teamId: string, playerId: string) => {
  aufrufe += 1;
  try {
    const v = previewLocalTransfermarktBuy({ saveId: save.saveId, seasonId: gs.season.id, teamId, playerId });
    return v.purchasePrice != null && v.cashBefore != null ? { preis: v.purchasePrice, kasse: v.cashBefore } : null;
  } catch {
    return null;
  }
};
let stand = gs;
for (let lauf = 1; lauf <= 2; lauf++) {
  const t0 = Date.now();
  const e = planeKiVormerkungen(stand, preisFuer);
  console.log(`Lauf ${lauf}: ${r2((Date.now() - t0) / 1000)} s | Preisabfragen gesamt ${aufrufe} | neu ${e.neu} | entfernt ${e.entfernt} | geprueft ${e.geprueft}`);
  stand = e.gameState;
}
const liste = stand.seasonState.kaufVormerkungen ?? [];
const jeTeam = new Map<string, number>();
for (const v of liste) jeTeam.set(v.teamId, (jeTeam.get(v.teamId) ?? 0) + 1);
console.log(`KI-Vormerkungen ${liste.length} bei ${jeTeam.size} Teams, hoechstens ${Math.max(0, ...jeTeam.values())} je Team`);
const verh = liste.map((v) => (v.reserviert ?? 0) / Math.max(0.01, v.marktwertDamals ?? 0.01));
if (verh.length) console.log(`Preis ÷ Marktwert: Ø ${r2(verh.reduce((a, b) => a + b, 0) / verh.length)}, min ${r2(Math.min(...verh))}, max ${r2(Math.max(...verh))}`);
const jeSpieler = new Map<string, number>();
for (const v of liste) jeSpieler.set(v.playerId, (jeSpieler.get(v.playerId) ?? 0) + 1);
console.log(`Spieler, die mehrere Teams vormerken (Konflikt im Fenster): ${[...jeSpieler.values()].filter((n) => n > 1).length} von ${jeSpieler.size}`);
