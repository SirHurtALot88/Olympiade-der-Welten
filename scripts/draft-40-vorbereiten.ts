import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { starteLigaDraft, laufeKiZuege } from "@/lib/draft/liga-draft-dienst";
import fs from "node:fs";
async function main() {
  const db = "/tmp/oly-draft-40.sqlite";
  for (const e of ["", "-wal", "-shm"]) fs.rmSync(db + e, { force: true });
  process.env.OLY_APP_SQLITE_PATH = db;
  const persistence = createPersistenceService();
  persistence.bootstrapSingleplayerSave();
  const saveId = persistence.createFreshSeasonOneSave({ name: "draft-40" }).saveId;
  const gs = persistence.getSaveById(saveId)!.gameState;
  const teamId = gs.teams[0]!.teamId;
  const draft = starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [teamId] });
  console.log("Sitze", Object.keys(draft.teams).length, "Reihenfolge", new Set(draft.reihenfolge).size, "Runden", draft.regeln);
  const e = laufeKiZuege({ persistence, saveId, maxPicks: 60 });
  console.log("KI-Picks", e.eintraege.length, "Teams", new Set((e.eintraege as any[]).map((x) => x.teamId)).size);
  fs.writeFileSync(db + ".ids.json", JSON.stringify({ saveId, teamId }));
}
main().then(() => process.exit(0));
