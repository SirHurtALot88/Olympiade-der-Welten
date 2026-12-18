/** Unterseiten der Einstellungen (Review 13.12.2026). Die Reiter dazu stehen in `@/lib/navigation` (EINSTELLUNGEN.tabs). */
export type EinstellungsTeil = "kosten" | "zugaenge" | "porto" | "meldungen" | "daten" | "protokoll";

export const EINSTELLUNGS_TEILE: Record<EinstellungsTeil, { label: string; untertitel: string }> = {
  kosten: { label: "Kostensätze", untertitel: "Kostensätze der Preis-Engine" },
  zugaenge: { label: "Zugänge", untertitel: "Billbee, eBay-Schnittstelle, Kampagnen und Konto" },
  porto: { label: "Porto und Einkauf", untertitel: "Porto je Bestellung, eBay-Gebührenaktion, Einkauf aus der Verkaufs-Tabelle" },
  meldungen: { label: "Meldungen", untertitel: "Meldungen aufs Handy und Handy-Widget" },
  daten: { label: "Datenstand", untertitel: "Aktualisierungen, Importe und Kartenbilder" },
  protokoll: { label: "Protokoll", untertitel: "Hintergrundläufe: wann sie liefen, wie lange, mit welchem Ergebnis" },
};

export function istEinstellungsTeil(v: string): v is Exclude<EinstellungsTeil, "kosten"> {
  return v !== "kosten" && Object.prototype.hasOwnProperty.call(EINSTELLUNGS_TEILE, v);
}
