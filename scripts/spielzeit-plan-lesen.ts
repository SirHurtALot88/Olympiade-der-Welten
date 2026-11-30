// Liest aus einer SPIELSTAND-KOPIE, an welchen Spieltagen die vier Disziplinen der Spielzeit-Regel spielen, mit Stempel und Umschlag
// (docs/design/lange-disziplinen-kuerzen-30-11.md, Abschnitt 7). Nutzung: OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/spielzeit-plan-lesen.ts <saveId>
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const [saveId] = process.argv.slice(2);
if (!process.env.OLY_APP_SQLITE_PATH || !saveId) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx ... <saveId>");
const gs = persistence().getSaveById(saveId)!.gameState;
function persistence() {
  return createPersistenceService();
}
console.log("Saison", gs.season.id, "Stempel", JSON.stringify((gs.seasonState as { spielzeitRegel?: unknown }).spielzeitRegel));
for (const e of gs.seasonState.disciplineSchedule ?? []) {
  for (const k of [e.discipline1, e.discipline2]) {
    if (k && ["basketball", "gewichtheben", "hockey", "spurt"].includes(k.disciplineId)) {
      console.log(e.matchdayId, k.disciplineId, "k=" + k.playerCount, JSON.stringify(arenaFormatByDisciplineId(gs as never, e.matchdayId, k.disciplineId)));
    }
  }
}
