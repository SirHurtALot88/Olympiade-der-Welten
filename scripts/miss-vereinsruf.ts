/**
 * MESSUNG VON VEREINSRUF UND SPIELER-ANSPRUCH AM ABBILD (Scheibe R1a, nur Lesen, Doku `docs/regeln/reputation.md`).
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/miss-vereinsruf.ts [--saveId <id>] [--team <teamId>]
 *
 * Immer auf einer KOPIE des Abbilds (nie der Live-Store). Zeigt die Ruf-Tabelle aller Teams mit den fuenf Teilen, die Verteilung des
 * Anspruchs ueber die Spieler und fuer ein Team (Standard: aktives Team des Spielstands), wie viele Kaderspieler und wie viele
 * Markt-Spieler einen Verein mit diesem Ruf als „passt“ sehen. Veraendert nichts.
 */
import { anspruchKern, passungKern, vereinsRufTabelle, mwPerzentil } from "@/lib/market/vereinsruf";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { getPlayerDisplayMarketValue } from "@/lib/foundation/player-display-market-value";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const persistence = createPersistenceService();
  const saves = persistence.listSaves();
  const saveId = arg("saveId");
  const save = saveId ? saves.find((s) => s.saveId === saveId) : saves[saves.length - 1];
  if (!save) throw new Error("kein Spielstand in der Datei");
  const gs = persistence.getSaveById(save.saveId)!.gameState;
  console.log(`Spielstand ${save.saveId}, Saison ${gs.season.id}, Spieltag ${gs.matchdayState.matchdayId}, ${gs.teams.length} Teams, ${gs.players.length} Spieler`);

  const t0 = Date.now();
  const tabelle = vereinsRufTabelle(gs);
  const ms1 = Date.now() - t0;
  const t1 = Date.now();
  vereinsRufTabelle(gs);
  console.log(`Ruf-Tabelle: erste Rechnung ${ms1} ms, zweite Abfrage ${Date.now() - t1} ms`);

  const zeilen = [...tabelle.jeTeam.values()].sort((a, b) => b.wert - a.wert);
  console.log("\nRuf  Team   " + ["Liga", "Platz", "Titel", "Kader", "Spons"].join("  "));
  for (const z of zeilen) {
    const name = gs.teams.find((t) => t.teamId === z.teamId)?.name ?? z.teamId;
    console.log(`${String(z.wert).padStart(3)}  ${z.teamId.padEnd(5)} ${z.teile.map((t) => String(t.wert).padStart(5)).join(" ")}  ${name}`);
  }
  const werte = zeilen.map((z) => z.wert);
  console.log(`\nRuf: min ${Math.min(...werte)}, Mittel ${(werte.reduce((a, b) => a + b, 0) / werte.length).toFixed(1)}, max ${Math.max(...werte)}`);

  const spieler = gs.players.map((p) => {
    const mw = getPlayerDisplayMarketValue(p) ?? 0;
    const ehr = berechnePersoenlichkeitsWerte(p).EHR;
    return { id: p.id, anspruch: anspruchKern({ mwPerzentil: mwPerzentil(gs, mw), ehrgeiz: ehr }) };
  });
  const bucket = [0, 0, 0, 0, 0];
  for (const s of spieler) bucket[Math.min(4, Math.floor(s.anspruch / 20))]! += 1;
  console.log(`Anspruch aller ${spieler.length} Spieler in Zwanzigerstufen (0-19, 20-39, 40-59, 60-79, 80-100): ${bucket.join(" / ")}`);

  const teamId = arg("team") ?? gs.teams.find((t) => t.humanControlled)?.teamId ?? gs.teams[0]!.teamId;
  const ruf = tabelle.jeTeam.get(teamId)!;
  const imKader = new Set(gs.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const anspruchVon = new Map(spieler.map((s) => [s.id, s.anspruch] as const));
  const passt = (fit: number | null) => (id: string) => passungKern({ anspruch: anspruchVon.get(id) ?? 0, ruf: ruf.wert, fit }).passt;
  const eigene = [...imKader];
  console.log(`\nTeam ${teamId}: Ruf ${ruf.wert} (Rang ${ruf.rang} von ${ruf.teamAnzahl})`);
  console.log(`  Kaderspieler (${eigene.length}), deren Anspruch ohne Fit zum Ruf passt: ${eigene.filter(passt(null)).length}`);
  const frei = gs.players.filter((p) => !gs.rosters.some((r) => r.playerId === p.id));
  for (const fit of [-10, 0, 10, 20]) {
    console.log(`  Spieler ohne Team (${frei.length}), Fit ${fit >= 0 ? "+" : ""}${fit}: passt ${frei.filter((p) => passt(fit)(p.id)).length}`);
  }
}

void main();
