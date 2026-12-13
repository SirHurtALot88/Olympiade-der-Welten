// Bereitet auf einer SPIELSTAND-KOPIE (OLY_APP_SQLITE_PATH, nie der echte Stand) einen Spieltag 1 mit einer
// gewuenschten Disziplin vor: Disziplin auf Spieltag 1 legen, KI-Aufstellungen fuer alle Teams, Kapitaen,
// Vorlauf ueber den Node-Weg (Quick-Sim). Teil von scripts/arena-alle-disziplinen-aufnahmen.mjs (29.11.).
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/arena-alle-disziplinen-vorbereiten.ts <saveId> <teamId> <disziplin>
import Database from "better-sqlite3";
import { parseJsonSpalte } from "@/lib/persistence/blob-ablage";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { setTeamCaptain, buildCaptainCandidateProfiles, hasPersistedTeamCaptain } from "@/lib/morale/team-captain-service";
import { beschleunigeArenaVorlaufPerQuickSim } from "@/lib/battle/arena-vorlauf-service";

const [saveId, teamId, disziplin] = process.argv.slice(2);
// Spieltag, der vorbereitet wird: Standard "matchday-1" (Neues Spiel); fuer einen laufenden Spielstand AHD_MATCHDAY=season-2-matchday-2 o. ae.
const MD = process.env.AHD_MATCHDAY || "matchday-1";
const pfad = process.env.OLY_APP_SQLITE_PATH;
if (!pfad || !saveId || !teamId || !disziplin) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx ... <saveId> <teamId> <disziplin>");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function bearbeite(f: (ss: any) => void) {
  const db = new Database(pfad as string);
  const ss = parseJsonSpalte<any>((db.prepare("select payload_json from season_states where save_id=?").get(saveId) as { payload_json: string | Uint8Array }).payload_json);
  f(ss);
  db.prepare("update season_states set payload_json=? where save_id=?").run(JSON.stringify(ss), saveId);
  db.close();
}

// 0) Zurueck auf den Ausgangsstand (AHD_BASIS = unberuehrte Kopie des Abbilds): ein Quick-Sim-Ende bucht den Spieltag im Spielstand,
// die naechste Disziplin braeuchte sonst einen frischen Spieltag. Alle Tabellen dieses Spielstands werden aus der Basis neu gelesen.
if (process.env.AHD_BASIS) {
  const db = new Database(pfad as string);
  db.exec(`attach database '${String(process.env.AHD_BASIS).replace(/'/g, "''")}' as basis`);
  const tabellen = (db.prepare("select name from basis.sqlite_master where type='table'").all() as Array<{ name: string }>).map((x) => x.name);
  for (const t of tabellen) {
    const spalten = (db.prepare(`pragma basis.table_info(${t})`).all() as Array<{ name: string }>).map((x) => x.name);
    if (!spalten.includes("save_id")) continue;
    db.prepare(`delete from main.${t} where save_id = ?`).run(saveId);
    db.prepare(`insert into main.${t} select * from basis.${t} where save_id = ?`).run(saveId);
  }
  db.close();
}

let gemerkt: unknown = null;
// 1) Disziplin auf Spieltag 1 (Platz 1); das Team ist fuer den Aufstellungslauf voruebergehend KI
// eslint-disable-next-line @typescript-eslint/no-explicit-any
bearbeite((ss: any) => {
  // Auftritt mit der groessten Spielerzahl (voll besetzte Bilder zeigen die Flaechenprobleme am ehesten)
  const eintraege = ss.disciplineSchedule.flatMap((m: any) => [m.discipline1, m.discipline2]).filter((x: any) => x.disciplineId === disziplin);
  if (!eintraege.length) throw new Error("Disziplin nicht im Spielplan: " + disziplin);
  const eintrag = eintraege.sort((x: any, y: any) => y.playerCount - x.playerCount)[0];
  const md1 = ss.disciplineSchedule.find((m: any) => m.matchdayId === MD);
  md1.discipline1 = { ...eintrag, occurrenceInSeason: 1 };
  if (md1.discipline2.disciplineId === disziplin) md1.discipline2 = { ...ss.disciplineSchedule.find((m: any) => m.matchdayId !== MD).discipline1 };
  // 07.12. (arena-hud-alle-formate): AHD_D2=<disziplin> legt zusaetzlich Disziplin 2 fest (Wechsel D1 -> D2 in der Arena),
  // AHD_FORMATE=disziplin:format,... setzt das Format dieses Spieltags in der Ziehung (formatVarianten.ziehung), statt es per Hash zu ziehen.
  const d2 = process.env.AHD_D2;
  if (d2 && d2 !== disziplin) {
    const e2 = ss.disciplineSchedule.flatMap((m: any) => [m.discipline1, m.discipline2]).filter((x: any) => x.disciplineId === d2)
      .sort((x: any, y: any) => y.playerCount - x.playerCount)[0];
    if (!e2) throw new Error("Disziplin 2 nicht im Spielplan: " + d2);
    md1.discipline2 = { ...e2, occurrenceInSeason: 1 };
  }
  if (process.env.AHD_FORMATE && ss.formatVarianten) {
    ss.formatVarianten.ziehung = ss.formatVarianten.ziehung ?? {};
    const z = (ss.formatVarianten.ziehung[MD] = { ...(ss.formatVarianten.ziehung[MD] ?? {}) });
    for (const paar of process.env.AHD_FORMATE.split(",")) {
      const [d, f] = paar.split(":");
      if (d && f) z[d] = f;
    }
  }
  gemerkt = ss.teamControlSettings[teamId];
  ss.teamControlSettings[teamId] = Object.assign({}, ss.teamControlSettings["A-A"], { teamId });
});

async function main() {
  const persistence = createPersistenceService();
  let gs = persistence.getSaveById(saveId)!.gameState;
  const batch = applyAiLegacyLineupBatchLocally({ saveId, seasonId: gs.season.id, matchdayId: MD, dryRun: false, includeWarningTeams: true, overwriteExisting: true }, persistence);
  console.log("batch", JSON.stringify(batch).slice(0, 600));
  gs = persistence.getSaveById(saveId)!.gameState;
  if (!hasPersistedTeamCaptain(gs, teamId)) {
    const k = buildCaptainCandidateProfiles(gs, teamId)[0] as unknown as { playerId?: string; id?: string } | undefined;
    const pid = k?.playerId ?? k?.id;
    if (pid) persistence.saveSingleplayerState(saveId, setTeamCaptain(gs, teamId, pid));
  }
  const scope = { saveId, seasonId: persistence.getSaveById(saveId)!.gameState.season.id, matchdayId: MD };
  const e = await beschleunigeArenaVorlaufPerQuickSim(scope, {}, persistence);
  console.log(`vorlauf ${disziplin}: weg=${e.weg} status=${e.status} ${e.dauerMs} ms`);
  // 3) Team wieder dem Menschen
  bearbeite((ss) => { ss.teamControlSettings[teamId] = gemerkt; });

  process.exit(0);
}
void main();
