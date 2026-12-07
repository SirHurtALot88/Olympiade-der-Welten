// Texte der Postfach-Meldungen: Spielername statt ID, deutsche Zahlen mit Einheit C. Reine Anzeige.

const MELDUNG_ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function meldungZahl(wert: number | string) {
  const zahl = typeof wert === "number" ? wert : Number(wert);
  return Number.isFinite(zahl) ? `${MELDUNG_ZAHL.format(zahl)} C` : `${wert} C`;
}

/** Text einer Transfer-Meldung: Spielername, deutsche Zahlen mit Einheit C. */
export function transferMeldungstext(spielerName: string, fee: number, salary: number) {
  return `${spielerName}: ${meldungZahl(fee)} Ablöse, ${meldungZahl(salary)} Gehalt.`;
}

/**
 * Löst in schon gespeicherten Meldungstexten rohe Spieler-IDs auf (Id -> Name) und formatiert das alte Muster
 * "<id>: 23.64 Fee, 7.22 Gehalt." deutsch mit Einheit C. Reine Anzeige; neue Texte brauchen es nicht mehr.
 */
export function meldungstextFuerAnzeige(text: string, spielerNameVon: (id: string) => string | null | undefined) {
  if (!text) return text;
  let aus = text.replace(/\b(player-[A-Za-z0-9_-]+?)(?=:|\s|,|\.\s|\.$|$)/g, (treffer, id: string) => spielerNameVon(id) ?? treffer);
  aus = aus.replace(/(-?\d+(?:\.\d+)?) Fee, (-?\d+(?:\.\d+)?) Gehalt\./g, (_t, fee: string, gehalt: string) => `${meldungZahl(fee)} Ablöse, ${meldungZahl(gehalt)} Gehalt.`);
  return aus;
}

