/**
 * Echter eBay-Status eines Artikels für Suche und Agenten-Abfrage (Chris 02.01.2027): das Artikel-Flag `active` sagt nur, dass LEC den
 * Artikel führt, nicht dass das Angebot läuft. Maßgeblich sind ebayActive (laut eBay-Abgleich), ebayEndedAt und delistMarkedAt.
 */
export type AngebotStatus = "laeuft" | "beendet" | "unbekannt";

export interface AngebotStatusEingabe {
  ebayActive: boolean | null;
  ebayEndedAt: Date | null;
  delistMarkedAt: Date | null;
}

export function angebotStatus(a: AngebotStatusEingabe): { status: AngebotStatus; vorgemerkt: boolean } {
  const status: AngebotStatus = a.ebayEndedAt != null || a.ebayActive === false ? "beendet" : a.ebayActive === true ? "laeuft" : "unbekannt";
  return { status, vorgemerkt: a.delistMarkedAt != null };
}

export const ANGEBOT_STATUS_TEXT: Record<AngebotStatus, string> = {
  laeuft: "eBay läuft",
  beendet: "eBay beendet",
  unbekannt: "eBay-Status unbekannt",
};
