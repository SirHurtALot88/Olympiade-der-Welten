/**
 * DER GROBE KORB EINER ZAHL IM NEBEL (10er oder 5er). Mehr als 100 gibt es nicht (Chris, 22.12.: „stats >100 zu zeigen ist auch unseriös“):
 * der oberste Korb reicht bis 100 und ist um einen Punkt breiter („90–100“ statt „100–109“), damit eine 100 nicht als „100–100“ verrät.
 * Werte über 100 gehören zu anderen Skalen und bleiben im normalen Korb.
 */
export function nebelKorb(wert: number, breite: number): { von: number; bis: number } {
  const roh = Math.max(0, Math.floor(wert / breite) * breite);
  if (wert > 100 || roh < 100 - breite) return { von: roh, bis: roh + breite - 1 };
  return { von: 100 - breite, bis: 100 };
}
