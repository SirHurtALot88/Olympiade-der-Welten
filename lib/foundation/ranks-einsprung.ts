/**
 * Einsprung in die Ranks-Seite (Chris 18.12.): Klick auf „Kaderstärke“ in der Team-Kopfzeile soll bei den Spieler-Ranks landen,
 * nicht bei den Team-Ranks. Die Ranks-Seite ist ein eigener Seitenzweig ohne gemeinsame Props, darum merkt sich dieses kleine
 * Modul den Wunsch kurz (nur Anzeige, kein Spielstand, kein Stempel). Der Wunsch verfällt nach wenigen Sekunden und wird beim
 * Lesen nicht gelöscht (React-Strict-Mode ruft Initialisierer doppelt auf).
 */
export type RanksEinsprung = { sicht: "teams" | "spieler" };

const GUELTIG_MS = 4000;
let wunsch: { daten: RanksEinsprung; um: number } | null = null;

export function merkeRanksEinsprung(daten: RanksEinsprung, jetzt: number = Date.now()): void {
  wunsch = { daten, um: jetzt };
}

export function leseRanksEinsprung(jetzt: number = Date.now()): RanksEinsprung | null {
  if (!wunsch || jetzt - wunsch.um > GUELTIG_MS) return null;
  return wunsch.daten;
}
