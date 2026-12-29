/**
 * Prüft die Leihe mit dem Ausland auf einer KOPIE eines Spielstands, nie auf dem echten:
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/zeige-leihe-ausland.ts [--schreiben] [--team=<teamId>]
 * Stempelt die Regeln, stellt auf „vor der Saison“, leiht einen Spieler aus dem Ausland, verleiht einen dorthin, lässt die KI laufen,
 * wertet die Auslandsligen, rechnet das Saisonende und prüft nach jedem Schritt: jeder Spieler genau einmal, Kassen, Kader.
 * `--schreiben` speichert den Stand nach den beiden Leihen (für die App-Aufnahme), ohne Saisonende.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gehaltsFaktor } from "@/lib/leihe/leihe-gehalt";
import { beendeLeihenZumSaisonende, leiheEinsaetze, leiheFenster } from "@/lib/leihe/leihe";
import { AUSLAND_WAHL, leiheAnsicht, leiheZug } from "@/lib/leihe/leihe-ansicht";
import { auslandLeiheMoeglich, insAuslandVerliehen } from "@/lib/leihe/leihe-ausland";
import { kiLeihRunde } from "@/lib/leihe/leihe-ki";
import { istJeSpieltagSaison } from "@/lib/finance/finanzen-je-spieltag";
import { istKiTeam } from "@/lib/klub/klub-beziehung";
import { geldText, spielerName, teamName } from "@/lib/klub/klub-handel-lesen";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { entwickleNichtGefuehrteSpieler, schattenSaisonende } from "@/lib/schatten/schatten-spielstand";
import { schattenWertungNachSpieltag } from "@/lib/schatten/schatten-wertung-spielstand";

function vorDerSaison(gs: GameState): GameState {
  const marke = { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return {
    ...gs,
    gamePhase: "season_active",
    season: { ...gs.season, currentMatchday: 1 },
    matchdayState: { ...gs.matchdayState, matchdayId: gs.season.matchdayIds?.[0] ?? gs.matchdayState.matchdayId, status: "open" },
    seasonState: { ...gs.seasonState, leihe: marke, auslandLeihe: marke, entwicklungsplaetze: marke, matchdayResults: [], playerDisciplinePerformances: [] } as GameState["seasonState"],
    // Auch die Auslandsligen beginnen von vorn.
    schattenWelt: gs.schattenWelt ? { ...gs.schattenWelt, wertung: undefined } : gs.schattenWelt,
  };
}

const alle = (gs: GameState) => [...gs.rosters.map((r) => r.playerId), ...(gs.schattenWelt?.teams.flatMap((t) => t.spieler.map((v) => v.p)) ?? [])];
const doppelt = (gs: GameState) => alle(gs).length - new Set(alle(gs)).size;
const kassen = (gs: GameState) => Math.round((gs.teams.reduce((s, t) => s + t.cash, 0) + (gs.schattenWelt?.teams.reduce((s, t) => s + t.kasse, 0) ?? 0)) * 100) / 100;
const gehaltVon = (gs: GameState, teamId: string) => Math.round(gs.rosters.reduce((s, r) => s + gehaltsFaktor(r, teamId) * (r.negotiatedAnnualSalary ?? r.salary ?? 0), 0) * 10) / 10;

const persistence = createPersistenceService();
const save = persistence.getActiveSave();
if (!save) throw new Error("kein Spielstand");
const start = vorDerSaison(save.gameState);
const ich = process.argv.find((a) => a.startsWith("--team="))?.slice(7) ?? start.teams.find((t) => !istKiTeam(start, t.teamId))!.teamId;
console.log(`Welt ${start.schattenWelt?.teams.length ?? 0} Klubs, Gehalt je Spieltag ${istJeSpieltagSaison(start)}, Fenster ${leiheFenster(start)}, möglich ${auslandLeiheMoeglich(start)}`);
let stand: GameState = { ...start, teams: start.teams.map((t) => (t.teamId === ich ? { ...t, cash: Math.max(t.cash, 15) } : t)) };
const zeile = (was: string) => {
  const t = stand.teams.find((x) => x.teamId === ich)!;
  console.log(`  [${was}] doppelt ${doppelt(stand)}, Spieler gesamt ${alle(stand).length}, Kasse ich ${geldText(t.cash)}, alle Kassen ${geldText(kassen(stand))}, mein Kader ${stand.rosters.filter((r) => r.teamId === ich).length}, mein Gehalt ${gehaltVon(stand, ich)}`);
};
console.log(`Ich: ${teamName(stand, ich)}`);
zeile("vorher");

// REIN: aus dem Ausland den ersten Spieler leihen, der klappt.
let rein: string | null = null;
for (const klub of stand.schattenWelt!.teams) {
  const a = leiheAnsicht(stand, ich, klub.id, { richtung: "leihen" });
  if (!a || a.sperre || !a.wahl) continue;
  const zug = leiheZug(stand, ich, "vorschlagen", { gegenTeamId: klub.id, wunsch: { richtung: "leihen", playerId: a.wahl.id, gehaltsAnteil: 0.7, einsatzVersprechen: true, kaufOption: true } });
  if (!zug.ok) continue;
  stand = zug.gameState;
  rein = a.wahl.id;
  console.log(`REIN: ${a.wahl.name} von ${a.partner.name} (${a.partner.manager}), ${zug.meldung}`);
  break;
}
zeile("nach rein");

// RAUS: einen eigenen Spieler ins Ausland geben.
let raus: string | null = null;
for (const r of stand.rosters.filter((x) => x.teamId === ich && !x.leihe)) {
  const a = leiheAnsicht(stand, ich, AUSLAND_WAHL, { richtung: "verleihen", playerId: r.playerId });
  if (!a || a.sperre || a.wahl?.id !== r.playerId) continue;
  const zug = leiheZug(stand, ich, "vorschlagen", { gegenTeamId: a.partner.teamId, wunsch: { richtung: "verleihen", playerId: r.playerId, gehaltsAnteil: 0.6 } });
  if (!zug.ok) {
    console.log(`  ${spielerName(stand, r.playerId)} -> ${a.partner.name}: ${zug.grund}`);
    continue;
  }
  stand = zug.gameState;
  raus = r.playerId;
  console.log(`RAUS: ${spielerName(stand, r.playerId)} an ${a.partner.name}, zur Wahl: ${a.klubWahl.map((k) => `${k.name} (${k.satz})`).join(" | ")}`);
  break;
}
zeile("nach raus");

const vorKi = stand;
stand = kiLeihRunde(stand);
const kiRein = stand.rosters.filter((r) => r.leihe?.ausland && r.teamId !== ich);
const kiRaus = insAuslandVerliehen(stand).filter((r) => r.leihe!.verleiherTeamId !== ich);
console.log(`KI: ${kiRein.length} aus dem Ausland, ${kiRaus.length} ins Ausland, ${stand.rosters.filter((r) => r.leihe && !r.leihe.ausland).length} in der Liga`);
for (const r of [...kiRein, ...kiRaus].slice(0, 8)) console.log(`  ${teamName(stand, r.leihe!.verleiherTeamId)} -> ${teamName(stand, r.teamId)}: ${spielerName(stand, r.playerId)}, Gebühr ${r.leihe!.gebuehr} C`);
const minKader = Math.min(...stand.teams.map((t) => stand.rosters.filter((r) => r.teamId === t.teamId && !r.leihe).length));
const maxKlub = Math.max(...stand.schattenWelt!.teams.map((t) => t.spieler.length));
const minKlubKasse = Math.min(...stand.schattenWelt!.teams.filter((t) => vorKi.schattenWelt!.teams.find((x) => x.id === t.id)!.kasse !== t.kasse).map((t) => t.kasse));
console.log(`  kleinster eigener Kader ${minKader}, größter Auslandskader ${maxKlub}, kleinste Kasse eines beteiligten Klubs ${geldText(minKlubKasse)}`);
zeile("nach KI");

if (process.argv.includes("--schreiben")) {
  persistence.saveSingleplayerState(save.saveId, stand, { status: save.status });
  const neu = persistence.getSaveById(save.saveId)!.gameState;
  console.log(`Gespeichert und neu gelesen: ${insAuslandVerliehen(neu).length} ins Ausland, ${neu.rosters.filter((r) => r.leihe?.ausland).length} aus dem Ausland.`);
  process.exit(0);
}

// Zehn Spieltage der Auslandsligen werten, unsere Einsätze bleiben leer (nur die Auslandsseite zählt hier).
for (const md of (stand.season.matchdayIds ?? []).slice(0, 10)) stand = schattenWertungNachSpieltag(stand, md);
if (raus) console.log(`Einsätze im Ausland: ${JSON.stringify(leiheEinsaetze(stand, raus))}`);

// Saisonende in der Reihenfolge des Spiels: Entwicklung und Jahresabschluss der Welt, dann enden die Leihen.
const vorEnde = stand;
stand = entwickleNichtGefuehrteSpieler(stand).gameState;
stand = schattenSaisonende(stand);
zeile("nach Jahresabschluss");
const nochDa = (id: string | null) => (id ? alle(stand).filter((p) => p === id).length : 0);
console.log(`  noch genau einmal da: rein ${nochDa(rein)}, raus ${nochDa(raus)}, ins Ausland Verliehene ${insAuslandVerliehen(stand).length} von ${insAuslandVerliehen(vorEnde).length}`);
stand = beendeLeihenZumSaisonende(stand);
zeile("nach Rückkehr");
console.log(`  offen: ${insAuslandVerliehen(stand).length} dort, ${stand.rosters.filter((r) => r.leihe).length} hier`);
if (rein) console.log(`  REIN zurück bei seinem Klub: ${stand.schattenWelt!.teams.some((t) => t.spieler.some((v) => v.p === rein)) && !stand.rosters.some((r) => r.playerId === rein)}`);
if (raus) console.log(`  RAUS zurück bei mir: ${stand.rosters.some((r) => r.playerId === raus && r.teamId === ich && !r.leihe)}`);
for (const k of stand.seasonState.klubZahlungen ?? []) if (k.playerId === rein || k.playerId === raus) console.log(`  Kontoauszug: ${k.art} ${teamName(stand, k.vonTeamId)} -> ${teamName(stand, k.anTeamId)} ${geldText(k.betrag)}`);
