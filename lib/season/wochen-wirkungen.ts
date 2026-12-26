/**
 * WAS BEIM ENDE EINER WOCHE OHNE SPIEL PASSIERT (27.12., Pakete P4 bis P6). Der eine Aufrufer ist `POST /api/kalender/fertig`
 * bei `weiter: true`; die Woche ist dann schon geschlossen und gespeichert. Jede Phase hängt hier ihren Zweig ein.
 */
import type { PersistenceService } from "@/lib/persistence/types";
import type { KalenderWoche } from "@/lib/season/saison-kalender";

export function fuehreWochenWirkungAus(input: { saveId: string; persistence: PersistenceService; woche: KalenderWoche }): void {
  void input;
}
