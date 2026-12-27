/**
 * WAS BEIM ENDE EINER WOCHE OHNE SPIEL PASSIERT (27.12., Pakete P4 bis P6). Der eine Aufrufer ist `POST /api/kalender/fertig`
 * bei `weiter: true`; die Woche ist dann schon geschlossen und gespeichert. Jede Phase hängt hier ihren Zweig ein.
 */
import { kiMarktListeAbschluss } from "@/lib/market/ki-markt-liste";
import type { PersistenceService } from "@/lib/persistence/types";
import { zuHabenAktivFuer } from "@/lib/resolve/zu-haben";
import type { KalenderWoche } from "@/lib/season/saison-kalender";
import { starteKiSaisonstartKaufLaufImHintergrund } from "@/lib/ai/ai-preseason-background-service";
import { schliesseTransfersNachPreseasonAb } from "@/lib/draft/draft-transfer-abschluss";
import { schliesseAbendWocheAb, schliesseAufstiegsWocheAb } from "@/lib/season/saisonende-wirkungen";
import { starteSaisonstartKaufNebenlauf } from "@/lib/season/saisonstart-kauflauf";
import { fuehreWinterpausenWocheAus } from "@/lib/season/winterpause-wirkung";

export async function fuehreWochenWirkungAus(input: { saveId: string; persistence: PersistenceService; woche: KalenderWoche }): Promise<void> {
  const { saveId, persistence, woche } = input;
  // Preseason Woche 2 ist zu (alle Menschen fertig): jetzt kaufen die KI-Klubs ein.
  if (woche.art === "preseason" && woche.imBlock === 2) starteKiKaeufe(input);
  if (woche.art === "winterpause") fuehreWinterpausenWocheAus({ saveId, persistence, woche: woche.imBlock as 1 | 2 | 3 });
  // Preseason Woche 3 ist zu: das Fenster schließt, die Formkarten der Saison liegen bereit („Transfers finalisieren“ entfällt).
  if (woche.art === "preseason" && woche.imBlock === 3) schliesseFenster(input);
  // ZU_HABEN (27.12.): nach dem Durchgang der KI-Klubs schreiben sie ihre Liste neu, damit die nächste Marktwoche frisch auswählt.
  if ((woche.art === "preseason" && woche.imBlock === 1) || woche.art === "winterpause") schreibeListeNeu(input);
  if (woche.art === "postseason") {
    const meldungen =
      woche.imBlock === 1
        ? await schliesseAufstiegsWocheAb(saveId, persistence)
        : woche.imBlock === 2
          ? await schliesseAbendWocheAb(saveId, persistence)
          : [];
    if (meldungen.length > 0) console.warn(`[kalender] Postseason Woche ${woche.imBlock}:`, meldungen.join(", "));
  }
}

function schreibeListeNeu({ saveId, persistence }: { saveId: string; persistence: PersistenceService }): void {
  const save = persistence.getSaveById(saveId);
  if (!save || !zuHabenAktivFuer(save.gameState)) return;
  const neu = kiMarktListeAbschluss(save.gameState, save.gameState.matchdayState.matchdayId);
  if (neu !== save.gameState) persistence.saveSingleplayerState(saveId, neu);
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
