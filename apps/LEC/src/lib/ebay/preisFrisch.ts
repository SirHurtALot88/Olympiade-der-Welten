/** Ein eBay-Preis aus dem direkten Abgleich, der höchstens so alt ist, gilt als aktuell und hat in der Anzeige Vorrang vor dem Billbee-VK. */
export const EBAY_PREIS_FRISCH_MS = 3 * 24 * 3_600_000;

/** Gilt der eBay-Preis eines Artikels als aktuell (direkt aus eBay, aktives Angebot, jünger als 3 Tage)? */
export function ebayPreisFrisch(a: { ebayPrice: number | null; ebayPriceAt: Date | null; ebayActive: boolean | null }, now: Date = new Date()): boolean {
  return a.ebayActive === true && a.ebayPrice !== null && a.ebayPrice > 0 && a.ebayPriceAt !== null && now.getTime() - a.ebayPriceAt.getTime() < EBAY_PREIS_FRISCH_MS;
}
