/**
 * Hintergrundprozess des Fensters zum Saisonwechsel, gestartet von `lib/season/wechsel-fenster-lauf.ts`.
 * Aufruf: `tsx scripts/saisonwechsel-lauf.ts <saveId>`. Meldet Fortschritt und Ergebnis als Zeilen auf stdout.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { advanceSeasonTransitionToWechselFenster } from "@/lib/season/season-transition-service";
import { ERGEBNIS_KENNUNG, wechselLaufZeile } from "@/lib/season/wechsel-fenster-lauf";
import { setzeWechselMelder } from "@/lib/season/wechsel-fortschritt";

async function main() {
  const saveId = process.argv[2];
  if (!saveId) throw new Error("Aufruf: saisonwechsel-lauf <saveId>");
  const persistence = createPersistenceService();
  const save = persistence.getSaveById(saveId);
  if (!save) throw new Error(`Spielstand nicht gefunden: ${saveId}`);
  setzeWechselMelder((fortschritt) => process.stdout.write(`${wechselLaufZeile(fortschritt)}\n`));
  const ergebnis = await advanceSeasonTransitionToWechselFenster(save, persistence);
  return { ok: Boolean(ergebnis.applied), fehler: ergebnis.applied ? null : ergebnis.blockingReasons.join(", ") };
}

main()
  .catch((error) => ({ ok: false, fehler: error instanceof Error ? error.message : String(error) }))
  .then((ergebnis) => {
    process.stdout.write(`\n${ERGEBNIS_KENNUNG}${JSON.stringify(ergebnis)}\n`, () => process.exit(ergebnis.ok ? 0 : 1));
  });
