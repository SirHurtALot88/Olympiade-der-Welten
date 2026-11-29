// NUR FUER AUFNAHMEN IN EINER SQLITE-KOPIE: stellt den aktuellen Spieltag eines Spielstands auf einen frueheren (gebuchten).
import { createPersistenceService } from "@/lib/persistence/persistence-service";
const [saveId, mdText] = process.argv.slice(2);
const p = createPersistenceService();
const save = p.getSaveById(saveId!)!;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = save.gameState as any;
const nr = Number(mdText);
const id = `${g.season.id}-matchday-${nr}`;
g.season.currentMatchday = nr;
g.matchdayState = { ...g.matchdayState, matchdayId: id };
p.saveSingleplayerState(saveId!, g, { restoresPreviousState: true } as never);
console.log("gesetzt", saveId, id);
