/**
 * Messung „Wissen für alle Gesichteten“ (14.12.): lässt auf einer KOPIE des Abbilds alle Teams mit einem offenen Auftrag drei Saisons laufen
 * (Saisongrenzen simuliert) und meldet je Saison: Gesichtete, Kurzberichte, Funde, Wissen je Spieler, Größe der Records.
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npx tsx scripts/miss-scout-wissen.ts [saisons=3]
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { fuehreScoutAuftraegeAus, legeScoutAuftragAn } from "@/lib/scouting/scout-auftraege";
import { getEffectiveScoutingLevel } from "@/lib/scouting/scouting-reveal-state";

const saisons = Number(process.argv[2] ?? 3);
const persistence = createPersistenceService();
const eintrag = (persistence as unknown as { listSaves: () => Array<{ id?: string; saveId?: string }> }).listSaves()[0]!;
const roh = persistence.getSaveById((eintrag.id ?? eintrag.saveId)!)!.gameState as GameState;

let gs: GameState = {
  ...roh,
  seasonState: { ...roh.seasonState, scoutAuftragRegel: { seasonId: roh.season.id, wechsel: [{ ab: null, format: "neu" }] } } as GameState["seasonState"],
};
const teams = gs.teams.map((t) => t.teamId);
const ZIELE: Array<{ art: "klasse"; className: string } | { art: "achse"; achse: "pow" | "spe" | "men" | "soc"; ab: number } | { art: "offen" }> = [
  { art: "achse", achse: "pow", ab: 55 }, { art: "achse", achse: "spe", ab: 55 }, { art: "achse", achse: "men", ab: 55 }, { art: "achse", achse: "soc", ab: 55 }, { art: "offen" },
];
teams.forEach((teamId, i) => {
  const r = legeScoutAuftragAn(gs, teamId, { quelle: i === 0 ? "mensch" : "chefscout", bereich: ZIELE[i % ZIELE.length]!, staerken: i % 2 === 0 ? [{ art: "disziplin", disziplinId: gs.disciplines[i % gs.disciplines.length]!.id, stufe: "solide" }] : [], filter: { auchAndereTeams: true } });
  if (r.ok) gs = r.gameState;
});
const startSaison = Number(gs.season.id.match(/(\d+)\D*$/)?.[1] ?? 1);
const spieltage = gs.season.totalMatchdays ?? gs.season.matchdayIds?.length ?? 20;
const stichproben = (teamIds: string[]) => {
  let gesichtet = 0, kurz = 0, funde = 0, bytes = 0, bekannt = 0;
  for (const teamId of teamIds) {
    const stand = gs.seasonState.scoutAuftraegeByTeamId?.[teamId];
    for (const a of stand?.auftraege ?? []) { gesichtet += a.gesichtet.length; funde += a.funde.length + a.knappDaneben.length; }
    const records = (gs.seasonState.scoutIntelByTeamId?.[teamId] ?? []).filter((r) => r.source === "auftrag");
    kurz += records.length;
    bytes += JSON.stringify(records).length;
    bekannt += records.filter((r) => getEffectiveScoutingLevel(gs, teamId, r.playerId) > 0).length;
  }
  return { gesichtetJeTeam: +(gesichtet / teamIds.length).toFixed(1), fundeJeTeam: +(funde / teamIds.length).toFixed(1), recordsJeTeam: +(kurz / teamIds.length).toFixed(1), bekanntJeTeam: +(bekannt / teamIds.length).toFixed(1), kbRecordsGesamt: +(bytes / 1024).toFixed(1) };
};
for (let s = 0; s < saisons; s += 1) {
  const nr = startSaison + s;
  gs = { ...gs, season: { ...gs.season, id: `season-${nr}`, year: nr }, seasonState: { ...gs.seasonState, seasonId: `season-${nr}`, scoutAuftragRegel: { seasonId: `season-${nr}`, wechsel: [{ ab: null, format: "neu" }] } } as GameState["seasonState"] };
  for (let md = 1; md <= spieltage; md += 1) {
    gs = { ...gs, season: { ...gs.season, currentMatchday: md } };
    gs = fuehreScoutAuftraegeAus(gs, { matchdayId: `matchday-${md}` });
    if (md === 1 || md === Math.round(spieltage / 2) || md === spieltage) console.log(`Saison ${nr} Spieltag ${md}:`, JSON.stringify(stichproben(teams)));
  }
}
console.log("Teams:", teams.length, "Spieltage je Saison:", spieltage);
