/**
 * Hintergrundprozess zum Ende einer Kalenderwoche, gestartet von `lib/season/wochen-nebenlauf.ts`.
 * Aufruf: `tsx scripts/wochen-lauf.ts <saveId> <winterpause|postseason> <Woche im Block>`.
 * Geschrieben wird einmal am Ende (alles oder nichts), das Ergebnis ist die letzte Zeile auf stdout.
 */
import { allesOderNichts } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { istRechenWoche, rechneWoche, WOCHEN_ERGEBNIS_KENNUNG, type Woche } from "@/lib/season/wochen-nebenlauf";

async function main() {
  const [saveId, art, imBlock] = process.argv.slice(2);
  const woche = { art, imBlock: Number(imBlock) } as Woche;
  if (!saveId || !istRechenWoche(woche)) throw new Error("Aufruf: wochen-lauf <saveId> <winterpause|postseason> <Woche>");
  if (!createPersistenceService().getSaveById(saveId)) throw new Error(`Spielstand nicht gefunden: ${saveId}`);
  const meldungen = await allesOderNichts(saveId, () => rechneWoche(saveId, createPersistenceService(), woche));
  return { ok: true, fehler: null, meldungen };
}

main()
  .catch((error) => ({ ok: false, fehler: error instanceof Error ? error.message : String(error) }))
  .then((ergebnis) => {
    process.stdout.write(`\n${WOCHEN_ERGEBNIS_KENNUNG}${JSON.stringify(ergebnis)}\n`, () => process.exit(ergebnis.ok ? 0 : 1));
  });
