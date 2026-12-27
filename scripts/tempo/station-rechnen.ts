/**
 * EINE STATION OHNE BROWSER RECHNEN: dieselbe Funktion wie im Spiel auf einer Kopie des Spielstands, dazu Dauer und Fingerabdruck des
 * entstandenen Stands. So lassen sich zwei Fassungen vergleichen: gleicher Fingerabdruck = gleiches Spielergebnis.
 *
 *   node scripts/tempo/station-rechnen.mjs --db /tmp/vorher.sqlite --station winter1 [--profil /tmp/prof] [--stand /tmp/stand.json]
 *
 * Schreibt nur in eine eigene Kopie der angegebenen Datei. Stationen: siehe STATIONEN.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

import { fuehreKiPreseasonLaufAus } from "@/lib/ai/ai-preseason-background-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { allesOderNichts } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { schliesseAbendWocheAb, schliesseAufstiegsWocheAb } from "@/lib/season/saisonende-wirkungen";
import { advanceSeasonTransitionToWechselFenster } from "@/lib/season/season-transition-service";
import { fuehreWinterpausenWocheAus } from "@/lib/season/winterpause-wirkung";

type Lauf = (saveId: string, persistence: ReturnType<typeof createPersistenceService>) => unknown;

const STATIONEN: Record<string, Lauf> = {
  winter1: (saveId, persistence) => fuehreWinterpausenWocheAus({ saveId, persistence, woche: 1 }),
  winter2: (saveId, persistence) => fuehreWinterpausenWocheAus({ saveId, persistence, woche: 2 }),
  winter3: (saveId, persistence) => fuehreWinterpausenWocheAus({ saveId, persistence, woche: 3 }),
  aufstieg: schliesseAufstiegsWocheAb,
  abend: schliesseAbendWocheAb,
  wechsel: (saveId, persistence) => advanceSeasonTransitionToWechselFenster(persistence.getSaveById(saveId)!, persistence),
  kaufen: (saveId, persistence) =>
    allesOderNichts(saveId, () =>
      fuehreKiPreseasonLaufAus({
        saveId,
        seasonId: persistence.getSaveById(saveId)!.gameState.season.id,
        scope: { room: null, participant: null, activeOwnerId: null },
        persistence,
      }),
    ),
};

/** Zeitstempel, UUIDs, Millisekunden-Kennungen und Laufzeiten sind in jedem Lauf anders und kein Spielergebnis. */
export function ohneZeit(gameState: GameState): string {
  return JSON.stringify(gameState, (schluessel, wert) => {
    if (/^(dauerMs|durationMs|elapsedMs|perf|timings?)$/i.test(schluessel)) return undefined;
    if (typeof wert === "number" && wert > 1.6e12 && wert < 2.2e12) return 0;
    return wert;
  })
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z?/g, "ZEIT")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "UUID")
    .replace(/1[67]\d{11}(-[a-z0-9]{4,10})?/g, "KENNUNG");
}

async function main() {
  const [saveId, station, standDatei] = process.argv.slice(2);
  const lauf = STATIONEN[station];
  if (!saveId || !lauf) throw new Error(`Station fehlt: ${Object.keys(STATIONEN).join(", ")}`);
  const persistence = createPersistenceService();
  if (!persistence.getSaveById(saveId)) throw new Error(`Spielstand nicht gefunden: ${saveId}`);
  const start = performance.now();
  await lauf(saveId, persistence);
  const ms = Math.round(performance.now() - start);
  const text = ohneZeit(createPersistenceService().getSaveById(saveId)!.gameState);
  if (standDatei) writeFileSync(standDatei, text);
  console.log(`STATION ${JSON.stringify({ station, ms, fingerabdruck: createHash("sha256").update(text).digest("hex").slice(0, 16), zeichen: text.length })}`);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
