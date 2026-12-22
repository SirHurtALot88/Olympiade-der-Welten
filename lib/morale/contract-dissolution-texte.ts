/** Meldungstexte zur Vertragsaufloesung (rein, ohne Dienst-Importe, damit die Ansicht sie laden kann). */

/** Fehlercode der Route in einen Satz uebersetzen; `null`, wenn der Code hier nicht zuhause ist. */
export function aufloesungFehlerText(code: string | undefined): string | null {
  if (code === "offer_not_available") return "Das Angebot steht nicht mehr offen — in dieser Saison wurde bereits entschieden.";
  if (code === "aufloesung_kasse_reicht_nicht") return "Die Kasse trägt den zahlbaren Rest nicht. Der Spieler bleibt vorerst.";
  return null;
}
