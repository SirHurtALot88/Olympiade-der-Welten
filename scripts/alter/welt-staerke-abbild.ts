/**
 * Welt-Staerke am Abbild (21.12., Entwicklung "neu8"): Schnitt, schwaechste 10 %, Spitze und Zahl ab 70 ueber ALLE Spieler (Kader, Ausland, Pool).
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/alter/welt-staerke-abbild.ts
 * Nur Lesen. Orientierung: `lib/alter/welt-staerke.ts`.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { weltStaerkeFuer } from "@/lib/alter/welt-staerke";

const p = createPersistenceService();
const liste = p.listSaves();
const save = liste.at(-1);
if (!save) throw new Error("kein Spielstand im Abbild");
const gs = p.getSaveById(save.saveId)!.gameState;
const ros = new Set(gs.rosters.map((r) => r.playerId));
const kader = weltStaerkeFuer(gs.players.filter((x) => ros.has(x.id)));
const ohne = weltStaerkeFuer(gs.players.filter((x) => !ros.has(x.id)));
console.log(`Spielstand ${save.name ?? save.saveId}, Saison ${gs.season.id}`);
console.log("Welt  ", weltStaerkeFuer(gs.players));
console.log("Kader ", kader);
console.log("Ohne Kader (Ausland und Pool)", ohne);
