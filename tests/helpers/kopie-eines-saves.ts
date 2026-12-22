/**
 * EIN DRAFT JE TESTDATEI STATT JE TESTFALL (22.12.): ein voller Liga-Draft kostet in CI rund 4 bis 5 Minuten. Die
 * Arena-Vorlauf-Tests bauten ihn je Fall neu und rissen unter Last die 7-Minuten-Grenze. Jetzt wird einmal gebaut
 * und je Fall eine eigene Kopie mit eigener Save-ID gezogen: kein Fall sieht, was ein anderer geschrieben hat.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

export function kopieMitEigenerSaveId(persistence: PersistenceService, quelleSaveId: string): string {
  const quelle = persistence.getSaveById(quelleSaveId);
  if (!quelle) throw new Error(`Vorlage ${quelleSaveId} fehlt`);
  const kopie = persistence.cloneSave(quelleSaveId, "Testkopie");
  // Die Save-ID steht auch IM Spielstand (Aufstellungen u. a.). Ohne Umschreiben gehoerten sie der Vorlage.
  const zustand = JSON.parse(JSON.stringify(quelle.gameState).split(quelleSaveId).join(kopie.saveId)) as GameState;
  persistence.saveSingleplayerState(kopie.saveId, zustand);
  return kopie.saveId;
}
