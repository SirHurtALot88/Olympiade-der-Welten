// Liest aus einer SPIELSTAND-KOPIE die gebuchten Ergebnisse einer Disziplin an einem Spieltag (fuer den Abgleich Endstand der Arena = Buchung,
// docs/design/lange-disziplinen-kuerzen-30-11.md Abschnitt 7). Nutzung: OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/spielzeit-buchung-lesen.ts <saveId> <matchdayId> <disziplin> [teamId]
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const [saveId, matchdayId, disciplineId, teamId] = process.argv.slice(2);
if (!process.env.OLY_APP_SQLITE_PATH || !saveId || !matchdayId || !disciplineId) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> tsx ... <saveId> <matchdayId> <disziplin> [teamId]");
const gs = createPersistenceService().getSaveById(saveId)!.gameState;
const mr = (gs.seasonState.matchdayResults ?? []).find((r) => r.matchdayId === matchdayId && r.seasonId === gs.season.id);
const zeilen = (gs.seasonState.disciplineResults ?? []).filter((r) => r.matchdayResultId === mr?.id && r.disciplineId === disciplineId);
console.log(`gebucht: ${mr ? "ja" : "nein"}, ${zeilen.length} Zeilen`);
for (const z of zeilen.filter((x) => !teamId || x.teamId === teamId)) {
  console.log(JSON.stringify({ team: z.teamId, seite: z.disciplineSide, quelle: z.resolutionSource, punkte: (z as { points?: number }).points, rest: Object.fromEntries(Object.entries(z).filter(([k]) => /score|result|rank|points|marge|duel/i.test(k))) }).slice(0, 400));
}
