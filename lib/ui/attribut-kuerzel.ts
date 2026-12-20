/**
 * Eine Kurzform je Attribut für die ganze App (Chris, 20.12.): POW HEA DET STA SPE DEX AWA INT WIL CHA SPI TRM.
 * Nur Anzeige-Text. Datenfelder (`power`, `health` …) bleiben unverändert.
 *
 * `torment` → `TRM` statt `TOR`: „TOR“ liest sich im Hockey-Kontext wie ein Treffer (Korrektur 1b der Einsatzliste).
 * POW/SPE sind zugleich die Achsen-Kürzel (Power/Speed), das ist gewollt, Attribut und Achse meinen dasselbe.
 * `height` hat im Lineup-Modell `HGT`.
 */
export const ATTRIBUT_KUERZEL: Readonly<Record<string, string>> = {
  power: "POW",
  health: "HEA",
  determination: "DET",
  stamina: "STA",
  speed: "SPE",
  dexterity: "DEX",
  awareness: "AWA",
  intelligence: "INT",
  will: "WIL",
  charisma: "CHA",
  spirit: "SPI",
  torment: "TRM",
  height: "HGT",
};

export function attributKuerzel(key: string): string {
  return ATTRIBUT_KUERZEL[key] ?? key.slice(0, 3).toUpperCase();
}
