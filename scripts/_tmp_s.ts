import { createPersistenceService } from "@/lib/persistence/persistence-service";
const gs = createPersistenceService().getSaveById("new-game-1797673557541-u8vat6")!.gameState;
const s = gs.seasonState as any;
console.log(gs.matchdayState?.matchdayId, gs.season.currentMatchday);
for (const k of ["spielervermittler","transferMitte","transferImmer","verhandlungRegel","angebotVorgang","transferWechsel","transferlisteRegel"]) console.log(k, JSON.stringify(s[k]?.wechsel));
