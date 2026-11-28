/**
 * TEAM-SEITE, KADER-REITER (28.11.): reine Regeln der Karten — Raster und Knoepfe. Getrennt vom Depth Chart
 * (`team-seite-modell.ts`), damit beides ohne React testbar bleibt.
 */

/**
 * Kartenraster des Kader-Reiters: zwei Reihen, mindestens sechs Spalten; bei Kadern ueber 12 waechst die Spaltenzahl mit.
 * Freie Plaetze (gestrichelte Felder) fuellen das Raster, nie ueber die zwei Reihen hinaus (Mockup 28.11.).
 */
export function kartenRaster(anzahl: number, soll: number): { spalten: number; frei: number } {
  const basis = Math.max(anzahl, soll <= 12 ? soll : anzahl);
  const spalten = Math.max(6, Math.ceil(basis / 2));
  return { spalten, frei: Math.max(0, spalten * 2 - anzahl) };
}

export type KnopfStatus = { aktiv: boolean; titel: string };

/**
 * VERLAENGERN (Chris 28.11.): nur im LETZTEN Vertragsjahr (kein vorzeitiges Verlaengern), ausserhalb davon grau MIT Hinweis,
 * nicht ausgeblendet. Dazu die Rechte des Betrachters und die Phase (`aktionenFrei` = Saisonende-/Setup-Fenster,
 * `inSaisonOffen` = Verlaengern zwischen den Spieltagen).
 */
export function verlaengernStatus(input: {
  restSaisons: number;
  darfVerwalten: boolean;
  aktionenFrei: boolean;
  inSaisonOffen: boolean;
  beschaeftigt: boolean;
  phasenHinweis: string | null;
}): KnopfStatus {
  if (!input.darfVerwalten) return { aktiv: false, titel: "Nur beim eigenen, gesteuerten Team möglich" };
  if (input.restSaisons > 1) {
    return { aktiv: false, titel: `Erst im letzten Vertragsjahr verlängerbar — Restlaufzeit ${input.restSaisons} Saisons` };
  }
  if (input.beschaeftigt) return { aktiv: false, titel: "Eine Verlängerung wird gerade bearbeitet" };
  if (!input.aktionenFrei && !input.inSaisonOffen) {
    return { aktiv: false, titel: input.phasenHinweis ?? "Die Gehaltsverhandlung öffnet im Saisonende-Fenster" };
  }
  return { aktiv: true, titel: "Verlängern — öffnet das Verhandlungsfenster" };
}

/** VERKAUFEN: immer erlaubt (Chris 24.11.), die Phase kann das Fenster nur noch zeitlich oeffnen; Hinweis statt Riegel. */
export function verkaufenStatus(input: {
  darfVerwalten: boolean;
  aktionenFrei: boolean;
  beschaeftigt: boolean;
  phasenHinweis: string | null;
}): KnopfStatus {
  if (!input.darfVerwalten) return { aktiv: false, titel: "Nur beim eigenen, gesteuerten Team möglich" };
  if (input.beschaeftigt) return { aktiv: false, titel: "Ein Verkauf wird gerade bearbeitet" };
  if (!input.aktionenFrei) return { aktiv: false, titel: input.phasenHinweis ?? "Verkaufen öffnet im Saisonende-Fenster" };
  return { aktiv: true, titel: "Verkaufen — öffnet das Verhandlungsfenster" };
}
