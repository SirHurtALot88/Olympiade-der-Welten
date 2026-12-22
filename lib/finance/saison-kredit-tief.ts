/** SAISON_KREDIT (22.12.): der tiefste vorausgesagte Kassenstand ab heute aus der Vorschau der Finanzseite. Eigene Datei, damit die Finanzseite ihn ohne Importkreis lesen kann. */
export function tiefAbHeute(modell: {
  kasse: number;
  prognoseEnde: number;
  saisonendeGebucht: boolean;
  verlauf: ReadonlyArray<{ art: string; gebucht: boolean; kasse: number }>;
}): number {
  const kommende = modell.saisonendeGebucht
    ? []
    : [...modell.verlauf.filter((punkt) => punkt.art === "spieltag" && !punkt.gebucht).map((punkt) => punkt.kasse), modell.prognoseEnde];
  return Math.round(Math.min(modell.kasse, ...kommende) * 100) / 100;
}
