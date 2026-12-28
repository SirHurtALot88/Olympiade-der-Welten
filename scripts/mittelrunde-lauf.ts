/**
 * Hintergrundprozess der KI-Einkaufsrunde zur Saisonmitte, gestartet von `lib/season/mittelrunde-nebenlauf.ts`.
 * Aufruf: `tsx scripts/mittelrunde-lauf.ts <saveId>`. Geschrieben wird einmal am Ende (alles oder nichts), das Ergebnis ist die
 * letzte Zeile auf stdout.
 */
import { fuehreMittelRundeGanzAus } from "@/lib/ai/ai-preseason-background-service";
import { setzeFortschrittsMelder } from "@/lib/ai/ki-mittelrunde";
import { MITTELRUNDE_ERGEBNIS_KENNUNG, MITTELRUNDE_FORTSCHRITT_KENNUNG } from "@/lib/season/mittelrunde-nebenlauf";

async function main() {
  const saveId = process.argv[2];
  if (!saveId) throw new Error("Aufruf: mittelrunde-lauf <saveId>");
  // Vorstandsvertrauen merken lohnt hier nicht: jede Buchung aendert Gelesenes (gemessen 0 Treffer in 95), die Kennung kostete nur Zeit.
  process.env.OLY_VERTRAUEN_MERKEN ??= "aus";
  setzeFortschrittsMelder((stand) => process.stdout.write(`${MITTELRUNDE_FORTSCHRITT_KENNUNG}${JSON.stringify(stand)}\n`));
  await fuehreMittelRundeGanzAus(saveId);
  return { ok: true, fehler: null };
}

main()
  .catch((error) => ({ ok: false, fehler: error instanceof Error ? error.message : String(error) }))
  .then((ergebnis) => {
    process.stdout.write(`\n${MITTELRUNDE_ERGEBNIS_KENNUNG}${JSON.stringify(ergebnis)}\n`, () => process.exit(ergebnis.ok ? 0 : 1));
  });
