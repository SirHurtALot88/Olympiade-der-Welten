/**
 * Einsprung in „Alle Teams“ der Team-Seite (Chris 18.12./21.12.): Klick auf „Kaderwert“ oder „Gehälter“ in der Kopfzeile soll dort mit
 * passender Sortierung landen. Die Team-Seite ist ein eigener Seitenzweig ohne gemeinsame Props, darum merkt sich dieses kleine Modul den
 * Wunsch kurz (nur Anzeige, kein Spielstand, kein Stempel). Wie `ranks-einsprung.ts`: verfällt nach wenigen Sekunden, wird beim Lesen
 * nicht gelöscht (React-Strict-Mode ruft Initialisierer doppelt auf).
 */
export type TeamLigaEinsprung = { key: "kaderwert" | "gehalt"; richtung: "auf" | "ab" };

const GUELTIG_MS = 4000;
let wunsch: { daten: TeamLigaEinsprung; um: number } | null = null;

export function merkeTeamLigaEinsprung(daten: TeamLigaEinsprung, jetzt: number = Date.now()): void {
  wunsch = { daten, um: jetzt };
}

export function leseTeamLigaEinsprung(jetzt: number = Date.now()): TeamLigaEinsprung | null {
  if (!wunsch || jetzt - wunsch.um > GUELTIG_MS) return null;
  return wunsch.daten;
}
