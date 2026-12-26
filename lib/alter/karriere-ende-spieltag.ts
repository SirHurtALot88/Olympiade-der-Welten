/**
 * KARRIEREENDE-ENTSCHEIDUNG IM SPIELTAGSABSCHLUSS (Scheibe A4, 21.12.): nach jedem gebuchten Spieltag prueft dieser Haken, ob die Saisonmitte erreicht ist, und laesst dann die Charaktere
 * mit erreichtem Karriereende-Alter entscheiden (`entscheideKarriereEnden`, je Saison genau einmal). Nie beim Klick. Ohne Stempel `karriereEnde` und `alterRegel` ein No-Op;
 * ein Fehler kippt den bereits gespeicherten Spieltagswechsel nicht (der Aufrufer faengt ihn ab).
 */
import type { PersistenceService } from "@/lib/persistence/types";
import { entscheideKarriereEnden } from "@/lib/alter/karriere-ende";
import { meldeKarriereEntscheidungen } from "@/lib/alter/karriere-vorzeichen";

export function fuehreKarriereEntscheidungenAus(input: { saveId: string; persistence: PersistenceService }): boolean {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return false;
  const entschieden = entscheideKarriereEnden(save.saveId, save.gameState);
  if (entschieden === save.gameState) return false;
  // KARRIERE-VORZEICHEN (26.12.): die eigenen Klubs erfahren es sofort, noch vor dem Fenster. Ohne Teil "karriere" dieselbe Referenz.
  const nachher = meldeKarriereEntscheidungen(entschieden);
  input.persistence.saveSingleplayerState(input.saveId, nachher, { status: save.status });
  return true;
}
