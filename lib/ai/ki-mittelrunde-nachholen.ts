/**
 * NACHHOLEN der KI-Einkaufsrunde zur Saisonmitte (`ki-mittelrunde.ts`): beim Versuch, weiterzuspielen, und beim Serverstart.
 * Der schwere Lauf wird erst bei Bedarf geladen.
 */
import { mittelRundeOffen } from "@/lib/ai/ki-mittelrunde";
import { istNurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import type { PersistenceService } from "@/lib/persistence/types";

/** So viele zuletzt bewegte Spielstaende prueft der Serverstart; alle anderen holt die Sperre beim Weiterspielen nach. */
const START_SPIELSTAENDE = 5;

/**
 * Stoesst die offene Runde dieses Spielstands an (bzw. haengt sich an den laufenden Lauf). `null`: nichts offen.
 * `lauf` loest sich auf, wenn der Lauf zu Ende ist; der Aufrufer prueft danach erneut mit `mittelRundeOffen`.
 */
export async function holeMittelRundeNach(input: {
  saveId: string;
  persistence: PersistenceService;
  logPrefix: string;
}): Promise<{ lauf: Promise<unknown> } | null> {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save || !mittelRundeOffen(save.gameState)) return null;
  // Vorrechnen im Speicher (`nurImSpeicher`): dort darf nichts im Hintergrund starten, die Sperre gilt trotzdem.
  if (istNurImSpeicher()) return { lauf: Promise.resolve(null) };
  const modul = await import("@/lib/ai/ai-preseason-background-service");
  const start = modul.starteKiMittelFensterLaufImHintergrund(input);
  return { lauf: start.promise ?? Promise.resolve(null) };
}

/** Serverstart: liegengebliebene Runden nacheinander fertig machen. Ein Fehler bei einem Spielstand haelt die anderen nicht auf. */
export async function holeOffeneMittelRundenNach(persistence: PersistenceService, logPrefix = "[serverstart]"): Promise<string[]> {
  const nachgeholt: string[] = [];
  const kandidaten = persistence
    .listSaves()
    .filter((eintrag) => eintrag.status !== "archived")
    .slice(0, START_SPIELSTAENDE);
  for (const eintrag of kandidaten) {
    try {
      const offen = await holeMittelRundeNach({ saveId: eintrag.saveId, persistence, logPrefix });
      if (!offen) continue;
      console.info(`${logPrefix} KI-Einkaufsrunde zur Saisonmitte wird nachgeholt: ${eintrag.saveId}`);
      nachgeholt.push(eintrag.saveId);
      await offen.lauf;
    } catch (error) {
      console.error(`${logPrefix} KI-Einkaufsrunde fuer ${eintrag.saveId} nicht nachgeholt:`, error);
    }
  }
  return nachgeholt;
}
