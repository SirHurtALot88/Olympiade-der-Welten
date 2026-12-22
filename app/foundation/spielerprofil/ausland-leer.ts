/**
 * AUSLANDS-DIREKTKAUF: was eine leere Leistungs-Kachel sagt. Unsere Punktelisten kennen Auslandsspieler nicht; eine Null waere falsch.
 * Zahlen nur aus der Auslandswertung (wie in der Bestenliste), sonst „keine Daten“.
 */
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";

export function leerText(data: Pick<PlayerDetailDrawerData, "ausland">): string {
  if (!data.ausland) return "Noch kein Einsatz in dieser Saison.";
  const saison = data.ausland.saison;
  if (!saison) return "Keine Daten aus der Auslandsliga.";
  return `In der Auslandsliga: ${saison.einsaetze} Einsätze, ${saison.pp.toLocaleString("de-DE")} PP. Weitere Angaben gibt es nicht.`;
}
