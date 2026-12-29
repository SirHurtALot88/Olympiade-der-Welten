/**
 * NACH DER BESTÄTIGTEN ABGABE (28.12.): was der Spieler nicht sofort sieht (Spieltags-Vorausrechnung, Arena-Vorlauf), läuft erst, wenn
 * die Antwort draußen ist. Die Aufstellung ist dann schon gespeichert. Läuft die Vorausrechnung nie (Neustart), holt die Arena sie beim
 * Öffnen selbst nach. Rückweg `OLY_ABGABE_NACHLAUF=aus`: wie bisher vor der Antwort.
 */
import { after } from "next/server";

export function nachDerAntwort(aufgabe: () => void): void {
  if (process.env.OLY_ABGABE_NACHLAUF?.trim().toLowerCase() === "aus") return aufgabe();
  try {
    after(aufgabe);
  } catch {
    // Außerhalb einer Anfrage (Tests, Skripte): sofort.
    aufgabe();
  }
}
