/**
 * Hintergrundprozess des KI-Kauffensters zum Saisonstart, gestartet von `lib/season/saisonstart-kauflauf.ts`.
 * Aufruf: `tsx scripts/saisonstart-kauflauf.ts <saveId>`, der Schreibbereich (Raum, Teilnehmer, Besitzer) als JSON auf stdin.
 * Meldet Schritt und Ergebnis als Zeilen auf stdout. Geschrieben wird einmal am Ende (alles oder nichts).
 */
import { fuehreKiPreseasonLaufAus, type KiPreseasonLaufScope } from "@/lib/ai/ai-preseason-background-service";
import { setzeSaisonstartMelder } from "@/lib/ai/ki-saisonstart-fortschritt";
import { allesOderNichts } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { SAISONSTART_ERGEBNIS_KENNUNG, SAISONSTART_SCHRITT_KENNUNG } from "@/lib/season/saisonstart-kauflauf";

async function liesScope(): Promise<KiPreseasonLaufScope> {
  let text = "";
  for await (const stueck of process.stdin) text += stueck;
  return JSON.parse(text) as KiPreseasonLaufScope;
}

async function main() {
  const saveId = process.argv[2];
  if (!saveId) throw new Error("Aufruf: saisonstart-kauflauf <saveId>");
  const scope = await liesScope();
  const persistence = createPersistenceService();
  const save = persistence.getSaveById(saveId);
  if (!save) throw new Error(`Spielstand nicht gefunden: ${saveId}`);
  const seasonId = save.gameState.season.id;
  const melde = (schritt: number) => process.stdout.write(`${SAISONSTART_SCHRITT_KENNUNG}${schritt}\n`);
  setzeSaisonstartMelder(melde);
  const antwort = await allesOderNichts(saveId, async () => {
    const ergebnis = await fuehreKiPreseasonLaufAus({ saveId, seasonId, scope, persistence: createPersistenceService() });
    melde(5);
    return ergebnis;
  });
  const fehlgeschlagen = !antwort.body.skipped && antwort.body.run?.status === "failed";
  return { ok: !fehlgeschlagen, fehler: fehlgeschlagen ? antwort.body.run?.blockingReasons.join(", ") || "lauf_fehlgeschlagen" : null };
}

main()
  .catch((error) => ({ ok: false, fehler: error instanceof Error ? error.message : String(error) }))
  .then((ergebnis) => {
    process.stdout.write(`\n${SAISONSTART_ERGEBNIS_KENNUNG}${JSON.stringify(ergebnis)}\n`, () => process.exit(ergebnis.ok ? 0 : 1));
  });
