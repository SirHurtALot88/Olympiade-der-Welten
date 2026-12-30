/**
 * KARRIEREENDE-ENTSCHEIDUNG IM SPIELTAGSABSCHLUSS (Scheibe A4, 21.12.): nach jedem gebuchten Spieltag prueft dieser Haken, ob die Saisonmitte erreicht ist, und laesst dann die Charaktere
 * mit erreichtem Karriereende-Alter entscheiden (`entscheideKarriereEnden`, je Saison genau einmal). Nie beim Klick. Ohne Stempel `karriereEnde` und `alterRegel` ein No-Op;
 * ein Fehler kippt den bereits gespeicherten Spieltagswechsel nicht (der Aufrufer faengt ihn ab).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";
import { bucheKarriereAus } from "@/lib/alter/karriere-aus";
import { meldeKarriereAus } from "@/lib/alter/karriere-aus-meldungen";
import { gleicheTransferGeldAb } from "@/lib/market/transfer-geld-sofort";
import { entscheideKarriereEnden } from "@/lib/alter/karriere-ende";
import { meldeKarriereEntscheidungen } from "@/lib/alter/karriere-vorzeichen";

/** Verletzungs-Faelle buchen, Bescheid sagen, geplatzte Wechsel zurueckzahlen. Rein; ohne neuen Fall dieselbe Referenz. */
export function karriereAusBeimAbschluss(saveId: string, gameState: GameState): GameState {
  const nachher = meldeKarriereAus(bucheKarriereAus(saveId, gameState));
  return nachher === gameState ? gameState : gleicheTransferGeldAb(nachher);
}

export function fuehreKarriereEntscheidungenAus(input: { saveId: string; persistence: PersistenceService }): boolean {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return false;
  // Verletzungen zuerst: wer aufhoeren muss, entscheidet zur Saisonmitte nicht mehr selbst.
  const verletzt = karriereAusBeimAbschluss(save.saveId, save.gameState);
  const entschieden = entscheideKarriereEnden(save.saveId, verletzt);
  // KARRIERE-VORZEICHEN (26.12.): die eigenen Klubs erfahren es sofort, noch vor dem Fenster. Ohne Teil "karriere" dieselbe Referenz.
  const nachher = entschieden === verletzt ? entschieden : meldeKarriereEntscheidungen(entschieden);
  if (nachher === save.gameState) return false;
  input.persistence.saveSingleplayerState(input.saveId, nachher, { status: save.status });
  return true;
}
