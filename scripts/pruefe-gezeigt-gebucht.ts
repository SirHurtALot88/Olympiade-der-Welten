/**
 * GEZEIGT = GEBUCHT, ALLE ZWANZIG DISZIPLINEN (02.01., docs/regeln/gezeigt-gebucht.md).
 *
 * Rechnet ein Spiel je Disziplin auf beiden Wegen und vergleicht den Endstand:
 *   gebucht  derselbe Runner wie Vorlauf und Buchung (lib/battle/arena-node-runner.ts)
 *   gezeigt  der Motor mit der Nutzlast des Arena-Hosts (Umschlag "alle"), bis zum Schluss abgespielt
 * Nur lesend, immer auf einer KOPIE des Spielstands:
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 \
 *     npx tsx scripts/pruefe-gezeigt-gebucht.ts <saveId> [disziplin,disziplin] [spieleJeDisziplin]
 * Ohne Spieltag gilt der erste der Saison; `battlefield@matchday-11` waehlt einen bestimmten.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { gezeigtGegenGebucht } from "@/lib/battle/gezeigt-gegen-gebucht";

async function main() {
  const [saveId, auswahl, anzahl] = process.argv.slice(2);
  if (!process.env.OLY_APP_SQLITE_PATH || !saveId) throw new Error("OLY_APP_SQLITE_PATH (Kopie!) und saveId angeben.");
  const save = createPersistenceService().getSaveById(saveId);
  if (!save) throw new Error(`Spielstand ${saveId} nicht gefunden.`);
  const tage = save.gameState.seasonState.disciplineSchedule ?? [];
  const disziplinen = auswahl && auswahl !== "alle" ? auswahl.split(",") : [...new Set(tage.flatMap((t) => [t.discipline1?.disciplineId, t.discipline2?.disciplineId]).filter((d): d is string => Boolean(d)))];
  let fehler = 0;
  for (const eintrag of disziplinen) {
    const [disziplin, spieltag] = eintrag.split("@") as [string, string | undefined];
    const tag = tage.find((t) => (!spieltag || t.matchdayId === spieltag) && (t.discipline1?.disciplineId === disziplin || t.discipline2?.disciplineId === disziplin));
    if (!tag) continue;
    const start = Date.now();
    for (const v of await gezeigtGegenGebucht({ gameState: save.gameState, saveId, matchdayId: tag.matchdayId, disziplin, anzahl: Number(anzahl) || 1 })) {
      if (!v.gleich) fehler += 1;
      console.log(`${v.gleich ? "gleich " : "ANDERS "} ${disziplin.padEnd(16)} ${v.spiel}  gebucht ${JSON.stringify(v.gebucht)}  gezeigt ${JSON.stringify(v.gezeigt)}${v.hinweis ? `  ${v.hinweis}` : ""} (${Date.now() - start} ms)`);
    }
  }
  console.log(fehler ? `${fehler} Spiel(e) weichen ab.` : "Alle verglichenen Spiele gleich.");
  process.exit(fehler ? 1 : 0);
}

void main();
