/**
 * BAUZEIT-TABELLE (07.12.): die EINE Stelle fuer die Zahlen. Ohne Abhaengigkeiten, damit auch die Seite sie lesen kann.
 * Chris, 07.12.: „je hoeher die stufe desto laenger dauert es“. Einheit: GEBUCHTE Spieltage (komplett gewertet), je ZIELSTUFE.
 */
export const BAUZEIT_SPIELTAGE: Readonly<Record<number, number>> = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 7 };

/** Bauzeit einer Zielstufe in Spieltagen (0 fuer Stufe 0 und ungueltige Werte). */
export function bauzeitFuerStufe(zielStufe: number): number {
  return BAUZEIT_SPIELTAGE[Math.round(zielStufe)] ?? 0;
}

/** „1 Spieltag“ / „5 Spieltage“. */
export function bauzeitText(spieltage: number): string {
  return `${spieltage} ${spieltage === 1 ? "Spieltag" : "Spieltage"}`;
}
