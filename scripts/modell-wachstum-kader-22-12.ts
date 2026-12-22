/**
 * RECHENMODELL WACHSTUM, KADERWEG (22.12.): die Saison-Prognose (`prognostiziereSaisonEntwicklung`, dieselbe Rechnung wie die Buchung) fuer alle Kader-Spieler
 * eines Spielstands zu Saisonbeginn, ohne und mit Stempel `wachstumsBremse`. Kein Saisonlauf, das Abbild wird nicht veraendert.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/modell-wachstum-kader-22-12.ts --save <id>
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import { baueTrainingsZielKontext, bestimmeTrainingsZiel } from "@/lib/training/spieltag-training";
import type { GameState } from "@/lib/data/olyDataTypes";

const GRUPPEN: Array<[string, (a: number) => boolean]> = [["<=20", (a) => a <= 20], ["21-23", (a) => a >= 21 && a <= 23], ["24-27", (a) => a >= 24 && a <= 27], ["28-30", (a) => a >= 28 && a <= 30], ["31-32", (a) => a >= 31 && a <= 32], ["33+", (a) => a >= 33], ["alle", () => true]];
const mittel = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const r = (x: number) => Math.round(x * 10) / 10;

const i = process.argv.indexOf("--save");
const save = createPersistenceService().getSaveById(process.argv[i + 1] ?? "");
if (!save) throw new Error("Spielstand nicht gefunden");
const basis = save.gameState;
const mit: GameState = { ...basis, seasonState: { ...basis.seasonState, wachstumsBremse: { seasonId: basis.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } };
const kader = new Set(basis.rosters.map((e) => e.playerId));
const zeilen: Array<{ alter: number; alt: number; neu: number }> = [];
for (const [gs, feld] of [[basis, "alt"], [mit, "neu"]] as const) {
  const kontext = baueTrainingsZielKontext(gs);
  let n = 0;
  for (const player of gs.players) {
    if (!kader.has(player.id)) continue;
    const bestimmt = bestimmeTrainingsZiel(kontext, player);
    const prognose = prognostiziereSaisonEntwicklung({ gameState: gs, player, ziel: bestimmt?.ziel ?? null, quelle: bestimmt?.quelle ?? "ki", modus: player.trainingMode ?? "mittel" });
    if (!prognose) continue;
    if (feld === "alt") zeilen.push({ alter: alterVonSpieler(gs, player.id) ?? 0, alt: prognose.nettoSumme, neu: 0 });
    else zeilen[n]!.neu = prognose.nettoSumme;
    n += 1;
  }
}
console.log("Alter | n | ohne Bremse | mit Bremse | ueber +30 ohne | ueber +30 mit");
for (const [name, f] of GRUPPEN) {
  const z = zeilen.filter((x) => f(x.alter));
  console.log([name, z.length, r(mittel(z.map((x) => x.alt))), r(mittel(z.map((x) => x.neu))), `${r((100 * z.filter((x) => x.alt > 30).length) / z.length)}%`, `${r((100 * z.filter((x) => x.neu > 30).length) / z.length)}%`].join(" | "));
}
