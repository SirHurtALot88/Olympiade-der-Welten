/**
 * „TOUR BEENDEN“ GILT UEBERALL (Chris, 2.1.: die Tour darf nach „beenden“ nicht staendig wiederkommen).
 *
 * `seasonState.tutorialStand` haengt am Spielstand; ein neues Spiel wuesste nichts davon und finge von vorne an. Deshalb merkt sich der Server
 * zusaetzlich je Manager (`ownerId`), dass er die Tour beendet hat. Nur Server. Reine Anzeige-Ablage, keine Spielregel.
 */
import { getDatabase } from "@/lib/persistence/sqlite";
import { schaltetTutorialWiederEin, type TutorialAktion } from "@/lib/tutorial/tutorial-stand";

export function istTutorialAbgeschaltet(ownerId: string): boolean {
  return getDatabase().prepare("SELECT 1 FROM tutorial_abgeschaltet WHERE owner_id = ?").get(ownerId) != null;
}

/** „nie“ merkt sich die Abschaltung; wer die Tour ueber das „?“ wieder einschaltet, hebt sie auf. Andere Aktionen aendern nichts. */
export function merkeTutorialAbschaltung(ownerId: string, aktion: TutorialAktion): void {
  if (aktion.aktion === "nie") {
    getDatabase().prepare("INSERT OR REPLACE INTO tutorial_abgeschaltet (owner_id, updated_at) VALUES (?, ?)").run(ownerId, new Date().toISOString());
  } else if (schaltetTutorialWiederEin(aktion)) {
    getDatabase().prepare("DELETE FROM tutorial_abgeschaltet WHERE owner_id = ?").run(ownerId);
  }
}
