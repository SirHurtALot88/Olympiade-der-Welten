/**
 * EIN Kürzel je Disziplin im ganzen Spiel (Seiten-Sichtung 22.12., Fund K6: „TIT/BAT/ISP" im Saisonstand, „TT/BF/SPY" anderswo).
 * Alle Seiten lesen diese Tabelle (Schlüssel = Katalog-Id der Disziplin), keine führt eine eigene.
 */
export const DISZIPLIN_KUERZEL: Record<string, string> = {
  tdm: "TDM",
  "mini-dm": "MDM",
  battlefield: "BF",
  gewichtheben: "GEW",
  climbing: "CLI",
  staffel: "STA",
  "time-trial": "TT",
  spurt: "SPU",
  tennis: "TEN",
  hockey: "HOC",
  showcase: "SHO",
  "speed-schach": "SCH",
  "takeshis-castle": "TAK",
  breaking: "BRK",
  wettessen: "WET",
  basketball: "BAS",
  football: "FOO",
  eiskunstlauf: "EIS",
  fechten: "FEC",
  "i-spy": "SPY",
};

/** Kürzel zu einer Disziplin-Id; unbekannte Ids bekommen die ersten drei Buchstaben des Namens. */
export function disziplinKuerzelVon(id: string, name?: string): string {
  return DISZIPLIN_KUERZEL[id] ?? (name ?? id).replace(/[^A-Za-zÄÖÜäöü]/g, "").slice(0, 3).toLocaleUpperCase("de");
}
