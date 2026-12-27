/**
 * DIE KI KAUFT IN DER PRESEASON, NICHT AM SAISONENDE (27.12., Paket P6; Spiele mit Saisonkalender).
 *
 * Ohne Kalender rechnet das Fenster zum Saisonwechsel nach den abgemachten Wechseln noch drei KI-Kaufrunden: Nachruecken unter den
 * Klubs, Kaeufe im Ausland und Ersatz fuer ans Ausland Verkaufte. Mit Kalender laesst der Saisonwechsel genau diese Runden aus
 * (`season-transition-service.ts`), und sie laufen hier: am Anfang des KI-Kauflaufs, also erst nach „Fertig“ in Preseason Woche 2.
 * Dieselben Funktionen, dieselbe Reihenfolge, nur spaeter. Das Fenster gilt dafuer genau waehrend dieses Laufs als offen.
 */
import { fuehreAuslandsKaufRunde } from "@/lib/ai/ki-ausland-runde";
import { schrittErledigt } from "@/lib/ai/ki-markt-runde";
import { fuehreNachrueckRunden } from "@/lib/ai/mehr-wechsel-runden";
import { fuehreNachkaufNachAusland } from "@/lib/ai/nachkauf-nach-ausland";
import type { GameState } from "@/lib/data/olyDataTypes";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { imNachholFenster, transferWechselAktiv } from "@/lib/market/transfer-wechsel-fenster";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import type { PersistenceService } from "@/lib/persistence/types";
import { kalenderFuer } from "@/lib/season/saison-kalender";

/** Spiele mit Kalender kaufen erst in der Preseason; alle anderen wie bisher am Saisonwechsel. */
export function kiKauftErstInDerPreseason(gameState: GameState): boolean {
  return kalenderFuer(gameState) != null && transferWechselAktiv(gameState);
}

/** Die Runden dieser Saison stehen noch aus (ab Saison 2, einmal je Saison). */
export function nachholRundenOffen(gameState: GameState): boolean {
  if (!kiKauftErstInDerPreseason(gameState)) return false;
  if (/season[-_\s]*1\b/i.test(`${gameState.season.id} ${gameState.season.name ?? ""}`)) return false;
  return gameState.seasonState.kiNachholRunden !== gameState.season.id;
}

/** Ein Fehler haelt den Kauflauf nicht auf; ohne Marke wird dann nichts als erledigt vermerkt. */
export function fuehreNachholRunden(input: { saveId: string; persistence: PersistenceService }): void {
  const vorher = input.persistence.getSaveById(input.saveId);
  if (!vorher || !nachholRundenOffen(vorher.gameState)) return;
  try {
    imNachholFenster(() =>
      mitRechenMerker(() =>
        gesammeltSpeichern(input.saveId, () => {
          // MARKTRUNDEN (K4): das Nachrücken unter den Klubs haben die drei Runden schon getan.
          const stand = input.persistence.getSaveById(input.saveId);
          if (!stand || !schrittErledigt(stand.gameState, "runde3")) fuehreNachrueckRunden(input);
          fuehreAuslandsKaufRunde(input);
          fuehreNachkaufNachAusland(input);
          const danach = input.persistence.getSaveById(input.saveId);
          if (!danach) return;
          const seasonState = { ...danach.gameState.seasonState, kiNachholRunden: danach.gameState.season.id };
          input.persistence.saveSingleplayerState(input.saveId, { ...danach.gameState, seasonState }, { status: danach.status });
        }),
      ),
    );
  } catch (error) {
    console.warn("[preseason] KI-Kaufrunden vom Saisonwechsel nicht gerechnet:", error);
  }
}
