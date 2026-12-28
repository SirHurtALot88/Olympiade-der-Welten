/**
 * MARKTRUNDEN IM VORRAT, DIE RECHNUNG (`markt-vorrat.ts`): was der nächste Klick auf „Weiter“ der Marktwoche (und der davor, „Zum
 * Angebot“) für die KI rechnen wird, schon vorher und nur im Speicher. Gerechnet wird mit denselben Funktionen wie im Klick selbst.
 */
import { kiMarktRunde, rundenRechnen, schrittErledigt, type KiMarktSchritt } from "@/lib/ai/ki-markt-runde";
import { aktualisiereKlubPlaene } from "@/lib/ai/klub-plan";
import type { GameState } from "@/lib/data/olyDataTypes";
import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import { kalenderHaltStand } from "@/lib/season/kalender-halt";
import { MARKT_RUNDEN, marktRundeVon } from "@/lib/season/markt-runden-stand";
import { kalenderFuer, schliesseKalenderWocheAb } from "@/lib/season/saison-kalender";
import { fuehreWochenWirkungAus } from "@/lib/season/wochen-wirkungen";

export type VorratSchritt = Extract<KiMarktSchritt, "auftakt" | "runde1" | "runde2" | "runde3">;

/** Welchen Schritt löst der nächste Klick aus, mit dem alle fertig sind? `null` = keinen, für den sich Vorrechnen lohnt. */
export function naechsterMarktSchritt(gameState: GameState): VorratSchritt | null {
  const halt = kalenderHaltStand(gameState);
  if (!halt || halt.gesperrt || halt.woche.art !== "preseason" || !rundenRechnen(gameState)) return null;
  const runde = marktRundeVon(gameState);
  const schritt = halt.woche.imBlock === 1 ? "auftakt" : runde != null ? (`runde${runde}` as VorratSchritt) : null;
  return schritt && !schrittErledigt(gameState, schritt) ? schritt : null;
}

/**
 * Der Stand, wie ihn `meldeKalenderFertig` (plus Klub-Pläne beim Wochenwechsel, wie in der Route) liefert, sobald der letzte Mensch fertig
 * ist. Welcher Mensch zuletzt klickt, ändert daran nichts.
 */
export function standWennAlleFertig(gameState: GameState): GameState {
  const woche = kalenderFuer(gameState)!.aktuell;
  const runde = marktRundeVon(gameState);
  if (runde != null && runde < MARKT_RUNDEN) {
    const kalender = gameState.seasonState.kalender;
    return {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        kalender: {
          seasonId: gameState.season.id,
          erledigtBis: kalender?.seasonId === gameState.season.id ? kalender.erledigtBis : 0,
          fertig: { wocheNr: woche.nr, teamIds: [] },
          marktRunde: { wocheNr: woche.nr, runde: runde + 1 },
        },
      },
    };
  }
  const zu = schliesseKalenderWocheAb(gameState, woche.nr);
  try {
    return aktualisiereKlubPlaene(zu);
  } catch (error) {
    console.warn("[markt-vorrat] Klub-Plaene uebersprungen:", error);
    return zu;
  }
}

/** Rechnet den nächsten Klick auf `save` voraus. Schreibt nie. `null` = nichts zu rechnen oder die Runde kam nicht zustande. */
export async function rechneMarktVorrat(save: PersistedSaveGame): Promise<{ schritt: VorratSchritt; gameState: GameState } | null> {
  const schritt = naechsterMarktSchritt(save.gameState);
  if (!schritt) return null;
  const { saveId } = save;
  const woche = kalenderFuer(save.gameState)!.aktuell;
  const lauf = await nurImSpeicher(
    saveId,
    async () => {
      const persistence = createPersistenceService();
      persistence.saveSingleplayerState(saveId, standWennAlleFertig(save.gameState));
      // „Zum Angebot“ schließt Woche 1: dort gehört alles dazu, was am Ende der Woche passiert, nicht nur die Runde.
      if (schritt === "auftakt") await fuehreWochenWirkungAus({ saveId, persistence, woche });
      else kiMarktRunde({ saveId, persistence, schritt });
    },
    save,
  );
  if (!lauf || !schrittErledigt(lauf.stand.gameState, schritt)) return null;
  return { schritt, gameState: lauf.stand.gameState };
}
