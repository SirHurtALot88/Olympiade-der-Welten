import { prisma } from "@/lib/db/client";
import { getAccessToken } from "../ebay/oauth";
import { fetchActiveListings, type EbayListing } from "../ebay/trading";

/**
 * Aktive eBay-Angebote live (Chris 28.12.2026: „der Vergleichswert ist nicht die Billbee-Datenbank, sondern eBay selbst“). Kurz zwischengespeichert,
 * damit mehrere Entwürfe in einem Zug nur einen Abruf auslösen. Fehlschlag = null; dann fällt die Anzeige auf die LEC-Merker zurück und sagt es.
 */
let cache: { at: number; liste: EbayListing[] } | null = null;
const GUELTIG_MS = 90_000;

export async function aktiveEbayAngebote(): Promise<EbayListing[] | null> {
  if (cache && Date.now() - cache.at < GUELTIG_MS) return cache.liste;
  try {
    const liste = await fetchActiveListings(await getAccessToken(prisma));
    cache = { at: Date.now(), liste };
    return liste;
  } catch {
    return null;
  }
}
