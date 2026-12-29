/**
 * Prüft die Leihe (KM6) auf einer KOPIE eines Spielstands, nie auf dem echten:
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/zeige-leihe.ts [--schreiben]
 * Stempelt die Regeln, stellt den Stand auf „vor der Saison“ und zeigt den KI-Durchgang samt Anfragen meines Klubs.
 * Ohne `--schreiben` bleibt alles im Speicher.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istKiTeam } from "@/lib/klub/klub-beziehung";
import { geldText, spielerName } from "@/lib/klub/klub-handel-lesen";
import { beendeLeihenZumSaisonende, einsatzBild, leiheWegSperre } from "@/lib/leihe/leihe";
import { leiheAnsicht, leiheZug } from "@/lib/leihe/leihe-ansicht";
import { kiLeihRunde } from "@/lib/leihe/leihe-ki";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

/** Alle Regeln, die die Leihe braucht, im Stand selbst; Saison auf Anfang gestellt. */
function vorDerSaison(gs: GameState): GameState {
  const marke = { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return {
    ...gs,
    gamePhase: "season_active",
    season: { ...gs.season, currentMatchday: 1 },
    matchdayState: { ...gs.matchdayState, matchdayId: gs.season.matchdayIds?.[0] ?? gs.matchdayState.matchdayId, status: "open" },
    seasonState: { ...gs.seasonState, leihe: marke, klubGedaechtnis: marke, klubGespraech: marke, entwicklungsplaetze: marke, matchdayResults: [], playerDisciplinePerformances: [] } as GameState["seasonState"],
  };
}

const persistence = createPersistenceService();
const save = persistence.getActiveSave();
if (!save) throw new Error("kein Spielstand");
const start = vorDerSaison(save.gameState);
const name = (gs: GameState, id: string) => gs.teams.find((t) => t.teamId === id)?.name ?? id;
const summe = (gs: GameState) => Math.round(gs.teams.reduce((s, t) => s + t.cash, 0) * 10) / 10;

const nachKi = kiLeihRunde(start);
console.log(`Kassen vorher ${geldText(summe(start))}, nachher ${geldText(summe(nachKi))}`);
for (const r of nachKi.rosters.filter((x) => x.leihe)) {
  const bild = einsatzBild(nachKi, r.playerId);
  console.log(`KI: ${name(nachKi, r.leihe!.verleiherTeamId)} -> ${name(nachKi, r.teamId)}: ${spielerName(nachKi, r.playerId)}, Gebühr ${r.leihe!.gebuehr} C, ${bild ? `${bild.einsaetze}/${bild.von}` : "ohne Geschichte"}`);
}

const ich = start.teams.find((t) => !istKiTeam(start, t.teamId))!.teamId;
console.log(`\nIch: ${name(start, ich)}`);
const kasse = start.teams.find((t) => t.teamId === ich)!.cash;
console.log(`Kasse ${geldText(kasse)}, für die Anfragen auf mindestens 8 C gesetzt (nur im Speicher).`);
let stand: GameState = { ...nachKi, teams: nachKi.teams.map((t) => (t.teamId === ich ? { ...t, cash: Math.max(t.cash, 8) } : t)) };
const mitKasse = stand;
let geliehen = 0;
const gruende = new Map<string, number>();
for (const team of stand.teams.filter((t) => t.teamId !== ich)) {
  const richtung = leiheWegSperre(stand, team.teamId, ich) ? "verleihen" : "leihen";
  if (richtung === "verleihen" && leiheWegSperre(stand, ich, team.teamId)) continue;
  const ansicht = leiheAnsicht(mitKasse, ich, team.teamId, { richtung });
  if (!ansicht?.wahl) continue;
  const zug = leiheZug(mitKasse, ich, "vorschlagen", { gegenTeamId: team.teamId, wunsch: { richtung, playerId: ansicht.wahl.id, gehaltsAnteil: 0.6 } });
  if (zug.ok) {
    console.log(`${richtung}: ${team.name}: ${zug.meldung} (Kosten Ausleiher ${ansicht.kosten?.summe} C)`);
    if (geliehen < 1) stand = zug.gameState;
    geliehen += 1;
  } else gruende.set(zug.grund, (gruende.get(zug.grund) ?? 0) + 1);
}
console.log(`${geliehen} Klubs sagen ja. Absagen:`);
for (const [grund, n] of [...gruende].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`  ${n}x ${grund}`);

const ende = beendeLeihenZumSaisonende(stand);
console.log(`\nSaisonende: ${ende.rosters.filter((r) => r.leihe).length} Leihen offen, Kassen ${geldText(summe(ende))}`);

if (process.argv.includes("--schreiben")) {
  persistence.saveSingleplayerState(save.saveId, stand, { status: save.status });
  console.log(`geschrieben: ${save.saveId}, Klub-Beispiel ${ich}`);
}
