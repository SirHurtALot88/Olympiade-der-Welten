/**
 * WAS EIN AUSLANDSKLUB ÜBER FREMDE SPIELER WEISS (22.12.): die EINE Stelle, an der Gebote und Handel den Wert eines Spielers lesen, der nicht im eigenen Kader ist.
 *
 * Chris 22.12.: „KI darf nur das sehen was ein Spieler auch sehen darf -> somit ist Scouting der wichtige Faktor um gute Angebote zu machen“.
 * Heute ist das der wahre Marktwert; der Thread „KI nur Gescoutetes sehen lassen“ setzt hier seine Scouting-Schätzung ein.
 * Attribute und Potenzial liest der Kauf nach Rolle nicht.
 */
export type FremdWert = (klubId: string, playerId: string) => number | undefined;

export function fremdeWerte(wahrerMarktwert: (playerId: string) => number | undefined): FremdWert {
  return (_klubId, playerId) => wahrerMarktwert(playerId);
}
