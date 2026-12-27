/**
 * WAS BEIM ENDE EINER WOCHE OHNE SPIEL PASSIERT (27.12., Pakete P4 bis P6). Der eine Aufrufer ist `POST /api/kalender/fertig`
 * bei `weiter: true`; die Woche ist dann schon geschlossen und gespeichert. Jede Phase hängt hier ihren Zweig ein.
 */
import type { PersistenceService } from "@/lib/persistence/types";
import type { KalenderWoche } from "@/lib/season/saison-kalender";
import { starteKiSaisonstartKaufLaufImHintergrund } from "@/lib/ai/ai-preseason-background-service";
import { schliesseAbendWocheAb, schliesseAufstiegsWocheAb } from "@/lib/season/saisonende-wirkungen";
import { starteSaisonstartKaufNebenlauf } from "@/lib/season/saisonstart-kauflauf";

export async function fuehreWochenWirkungAus(input: { saveId: string; persistence: PersistenceService; woche: KalenderWoche }): Promise<void> {
  const { saveId, persistence, woche } = input;
  // Preseason Woche 2 ist zu (alle Menschen fertig): jetzt kaufen die KI-Klubs ein.
  if (woche.art === "preseason" && woche.imBlock === 2) starteKiKaeufe(input);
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
