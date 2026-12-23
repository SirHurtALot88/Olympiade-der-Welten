/**
 * FORTSCHRITT DES SPIELTAGSABSCHLUSSES (23.12.): zur Saisonmitte und am Saisonende rechnet der Abschluss Minuten. Die Rechnung meldet hier, an
 * welchem Abschnitt sie ist; die Oberfläche zeigt es an. Reine Anzeige: ohne Zuhörer (bisheriger Weg, Skripte, Tests) passiert nichts.
 * Bewusst ohne Abhängigkeiten, auch der Browser lädt die Datei.
 */
export const ABSCHLUSS_SCHRITTE = [
  "Spieltag auswerten",
  "Verkäufe und Vormerkungen ausführen",
  "KI-Klubs machen Angebote",
  "Angebote zwischen den Klubs verhandeln",
  "Nachrücker und Käufe im Ausland",
  "Auslandsangebote und Nachwuchs",
  "Verträge und Transferliste abschließen",
] as const;

export type AbschlussSchritt = (typeof ABSCHLUSS_SCHRITTE)[number];

const prozess = globalThis as typeof globalThis & { __olyAbschlussZuhoerer?: (schritt: AbschlussSchritt) => void };

export function hoereAbschlussSchritte(zuhoerer: (schritt: AbschlussSchritt) => void) {
  prozess.__olyAbschlussZuhoerer = zuhoerer;
}

export function meldeAbschlussSchritt(schritt: AbschlussSchritt) {
  prozess.__olyAbschlussZuhoerer?.(schritt);
}

/** Die Zeile unter „Spieltag wird abgeschlossen“, solange die Rechnung läuft (Saisonmitte und Saisonende dauern Minuten). */
export function abschlussWarteText(schritt: AbschlussSchritt | null, sekunden: number): string {
  const nummer = schritt ? ABSCHLUSS_SCHRITTE.indexOf(schritt) + 1 : 0;
  const wo = nummer > 0 ? `Schritt ${nummer} von ${ABSCHLUSS_SCHRITTE.length}: ${schritt}` : "Die Rechnung läuft";
  const zeit = `${Math.floor(sekunden / 60)}:${String(sekunden % 60).padStart(2, "0")}`;
  return `${wo} (${zeit} Minuten). Bitte solange nichts ändern, sonst wird neu gerechnet.`;
}
