/**
 * WELCHES BILD TRAEGT WELCHER AWARD (Award-Tafel der Karriereseite). DIE EINE Tabelle: ein eigener Pokal (PixelLab) ersetzt spaeter
 * genau eine Zeile. Der Wert ist der Dateiname unter `public/sprites/awards/<emblem>-gold|silber|bronze.png`.
 *
 * Ohne eigenes Emblem (geliehen, siehe `OHNE_EIGENES_EMBLEM`): die vier Auszeichnungen des Saisonrueckblicks.
 */
export const AWARD_EMBLEM: Record<string, string> = {
  mvp: "mvp",
  allstar: "allstar",
  pow: "pow",
  spe: "spe",
  men: "men",
  soc: "soc",
  spieltag: "spieltag",
  mip: "mip",
  rookie: "rookie",
  neuzugang: "neuzugang",
  schnaeppchen: "schnaeppchen",
  allrounder: "allrounder",
  comeback: "comeback",
  fanliebling: "fanliebling",
  eisern: "eisern",
  meister: "meister",
  // Geliehen:
  "rb-spieler": "kapitaen", // Stern-Schild (der Kapitaens-Award wird nicht vergeben)
  "rb-mvs": "pp", // Krone (Emblem des gestrichenen Awards „Krone der Konstanz“)
  "rb-monster": "disziplin", // Fackel (Emblem des gestrichenen Awards „Disziplin-Koenig“)
  "rb-transfer": "neuzugang", // Vertragsrolle
};

export const OHNE_EIGENES_EMBLEM: readonly string[] = ["rb-spieler", "rb-mvs", "rb-monster", "rb-transfer"];
