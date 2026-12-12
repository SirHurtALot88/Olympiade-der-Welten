/* eslint-disable @typescript-eslint/no-explicit-any -- Spielstand-JSON einer Kopie, Hilfsskript wie scripts/arena-alle-disziplinen-vorbereiten.ts */
// Nur fuer die Sichtpruefung der neuen Jolia-Figur (07.12.) auf einer SPIELSTAND-KOPIE, nie auf dem echten Stand.
// Jolia ist in Chris' Spielstand vereinslos (Vertrag bei N-N zu Saisonende 1 ausgelaufen). Damit sie in einer echten
// App-Arena steht, legt dieses Skript auf der Kopie:
//   1) einen Kaderplatz fuer Jolia im Team <teamId> an (Kopie eines bestehenden Kaderplatzes dieses Teams),
//   2) die Disziplin <disziplin> auf den Spieltag AHD_MATCHDAY (Muster scripts/arena-alle-disziplinen-vorbereiten.ts),
//   3) KI-Aufstellungen fuer alle Teams, dann Jolia in die Aufstellung (falls die KI sie nicht schon gesetzt hat) von <teamId> in dieser Disziplin,
//   4) den Vorlauf per Quick-Sim.
//   OLY_APP_SQLITE_PATH=<kopie> AHD_MATCHDAY=season-2-matchday-2 npx tsx docs/design/figur-jolia-eclair-07-12/arena-vorbereiten.ts <saveId> <teamId> <disziplin>
import Database from "better-sqlite3";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { beschleunigeArenaVorlaufPerQuickSim } from "@/lib/battle/arena-vorlauf-service";

const [saveId, teamId, disziplin] = process.argv.slice(2);
const MD = process.env.AHD_MATCHDAY || "matchday-1";
const pfad = process.env.OLY_APP_SQLITE_PATH;
const JOLIA = "player-2529-jolia-noireclair";
const ROSTER = "roster-jolia-sichtpruefung-07-12";
if (!pfad || !saveId || !teamId || !disziplin) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx ... <saveId> <teamId> <disziplin>");
if (/hetzner-live|oly-app\.sqlite$/.test(pfad) && !/scratchpad|tmp/.test(pfad)) throw new Error("nur auf einer Kopie");

function bearbeite(f: (ss: any) => void) {
  const db = new Database(pfad as string);
  const ss = JSON.parse((db.prepare("select payload_json from season_states where save_id=?").get(saveId) as { payload_json: string }).payload_json);
  f(ss);
  db.prepare("update season_states set payload_json=? where save_id=?").run(JSON.stringify(ss), saveId);
  db.close();
}

// 1) Kaderplatz
{
  const db = new Database(pfad);
  const vorhanden = db.prepare("select 1 from rosters where save_id=? and roster_id=?").get(saveId, ROSTER);
  if (!vorhanden) {
    const vorlage = (db.prepare("select payload_json from rosters where save_id=?").all(saveId) as Array<{ payload_json: string }>)
      .map((r) => JSON.parse(r.payload_json)).find((r) => r.teamId === teamId);
    if (!vorlage) throw new Error("kein Kaderplatz als Vorlage fuer " + teamId);
    const neu = { ...vorlage, id: ROSTER, playerId: JOLIA };
    db.prepare("insert into rosters (save_id, roster_id, payload_json) values (?,?,?)").run(saveId, ROSTER, JSON.stringify(neu));
  }
  db.close();
}

let gemerkt: unknown = null;
// 2) Disziplin auf den Spieltag, Team voruebergehend KI
bearbeite((ss: any) => {
  const eintraege = ss.disciplineSchedule.flatMap((m: any) => [m.discipline1, m.discipline2]).filter((x: any) => x.disciplineId === disziplin);
  if (!eintraege.length) throw new Error("Disziplin nicht im Spielplan: " + disziplin);
  const eintrag = eintraege.sort((x: any, y: any) => y.playerCount - x.playerCount)[0];
  const md = ss.disciplineSchedule.find((m: any) => m.matchdayId === MD);
  md.discipline1 = { ...eintrag, occurrenceInSeason: 1 };
  if (md.discipline2.disciplineId === disziplin) md.discipline2 = { ...ss.disciplineSchedule.find((m: any) => m.matchdayId !== MD).discipline1 };
  gemerkt = ss.teamControlSettings[teamId];
  ss.teamControlSettings[teamId] = Object.assign({}, ss.teamControlSettings["A-A"], { teamId });
});

async function main() {
  const persistence = createPersistenceService();
  let gs = persistence.getSaveById(saveId)!.gameState;
  const batch = applyAiLegacyLineupBatchLocally({ saveId, seasonId: gs.season.id, matchdayId: MD, dryRun: false, includeWarningTeams: true, overwriteExisting: true }, persistence);
  console.log("batch", JSON.stringify(batch).slice(0, 300));
  // 3) Jolia in der Aufstellung
  bearbeite((ss: any) => {
    const ld = (ss.lineupDrafts as any[]).find((l) => l.teamId === teamId && l.matchdayId === MD);
    if (!ld) throw new Error("keine Aufstellung " + teamId + " " + MD);
    // Hat die KI Jolia schon aufgestellt (am 07.12. auf Platz 2 = Runde 3), bleibt es dabei. Ein Platztausch an dieser
    // Stelle haelt nicht: der Vorlauf schreibt die Aufstellung aus dem Speicher des Persistenzdienstes zurueck.
    if (!ld.entries.some((x: any) => x.disciplineId === disziplin && x.playerId === JOLIA)) {
      const e = ld.entries.find((x: any) => x.disciplineId === disziplin && x.slotIndex === 0);
      if (!e) throw new Error("kein Platz 0 in " + disziplin);
      console.log("ersetze", e.playerId, "durch", JOLIA);
      e.playerId = JOLIA;
      e.activePlayerId = ROSTER;
    }
  });
  gs = persistence.getSaveById(saveId)!.gameState;
  const scope = { saveId, seasonId: gs.season.id, matchdayId: MD };
  const e = await beschleunigeArenaVorlaufPerQuickSim(scope, {}, persistence);
  console.log(`vorlauf ${disziplin}: weg=${e.weg} status=${e.status} ${e.dauerMs} ms`);
  bearbeite((ss) => { ss.teamControlSettings[teamId] = gemerkt; });
  process.exit(0);
}
void main();
