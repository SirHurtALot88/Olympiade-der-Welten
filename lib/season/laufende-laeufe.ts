/**
 * GENAU EIN LAUF JE SPIELSTAND für lange Schritte, die im Server-Prozess rechnen (Ende einer Kalenderwoche, „Neue Saison
 * starten“): ein zweiter Klick, Tab oder Mitspieler bekommt „läuft schon“. Nur im Speicher, ein Neustart räumt auf.
 */
const speicher = globalThis as typeof globalThis & { __olyLaufendeLaeufe?: Set<string> };
const laeufe = (speicher.__olyLaufendeLaeufe ??= new Set<string>());

export const LAEUFT_SCHON = "laeuft_schon";

export const wochenLaufSchluessel = (saveId: string) => `woche:${saveId}`;
export const saisonSetupSchluessel = (saveId: string) => `saisonsetup:${saveId}`;

export function laeuftSchon(schluessel: string): boolean {
  return laeufe.has(schluessel);
}

/** Belegt den Schlüssel und gibt die Freigabe zurück, oder `null`, wenn schon einer läuft. */
export function beginneLauf(schluessel: string): (() => void) | null {
  if (laeufe.has(schluessel)) return null;
  laeufe.add(schluessel);
  return () => void laeufe.delete(schluessel);
}
