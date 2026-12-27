/**
 * WAS BEIM ENDE EINER WOCHE OHNE SPIEL PASSIERT (27.12., Pakete P4 bis P6). Der eine Aufrufer ist `POST /api/kalender/fertig`
 * bei `weiter: true`; die Woche ist dann schon geschlossen und gespeichert. Jede Phase hängt hier ihren Zweig ein.
 */
import type { PersistenceService } from "@/lib/persistence/types";
import type { KalenderWoche } from "@/lib/season/saison-kalender";
import { starteKiSaisonstartKaufLaufImHintergrund } from "@/lib/ai/ai-preseason-background-service";
import { schliesseTransfersNachPreseasonAb } from "@/lib/draft/draft-transfer-abschluss";
import { starteSaisonstartKaufNebenlauf } from "@/lib/season/saisonstart-kauflauf";
import { istRechenWoche, rechneWoche, rechneWocheImNebenlauf } from "@/lib/season/wochen-nebenlauf";

export async function fuehreWochenWirkungAus(input: { saveId: string; persistence: PersistenceService; woche: KalenderWoche }): Promise<void> {
  const { saveId, persistence, woche } = input;
  // Preseason Woche 2 ist zu (alle Menschen fertig): jetzt kaufen die KI-Klubs ein.
  if (woche.art === "preseason" && woche.imBlock === 2) starteKiKaeufe(input);
  // Preseason Woche 3 ist zu: das Fenster schließt, die Formkarten der Saison liegen bereit („Transfers finalisieren“ entfällt).
  if (woche.art === "preseason" && woche.imBlock === 3) schliesseFenster(input);
  // Winterpause und Postseason 1–2 rechnen lange: im Nebenprozess, sonst wie bisher hier (`wochen-nebenlauf.ts`).
  if (istRechenWoche(woche)) {
    const meldungen = (await rechneWocheImNebenlauf({ saveId, woche })) ?? (await rechneWoche(saveId, persistence, woche));
    if (meldungen.length > 0) console.warn(`[kalender] Postseason Woche ${woche.imBlock}:`, meldungen.join(", "));
  }
}

function schliesseFenster({ saveId, persistence }: { saveId: string; persistence: PersistenceService }): void {
  const save = persistence.getSaveById(saveId);
  if (!save) return;
  const zu = schliesseTransfersNachPreseasonAb(save.gameState, saveId);
  if (zu !== save.gameState) persistence.saveSingleplayerState(saveId, zu);
}

/** Erst nach den Schreibvorgängen des Aufrufers: der Lauf liest frisch und sperrt ggf. den Spielstand. */
function starteKiKaeufe({ saveId, persistence }: { saveId: string; persistence: PersistenceService }): void {
  setImmediate(() => {
    const lauf = { saveId, scope: { room: null, participant: null, activeOwnerId: null }, persistence, logPrefix: "[preseason-woche-2]" };
    try {
      if (!starteSaisonstartKaufNebenlauf(lauf)) starteKiSaisonstartKaufLaufImHintergrund(lauf);
    } catch (error) {
      console.warn("[preseason] KI-Kaeufe nach Woche 2 nicht gestartet:", error);
    }
  });
}
