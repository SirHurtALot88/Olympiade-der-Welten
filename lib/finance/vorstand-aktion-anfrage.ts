/**
 * Der Request-Inhalt fuer `POST /api/finance/vorstand`. Reicht ALLE Angaben der Aktion weiter (auch `wahl` und `punkte`): einzeln
 * aufgezaehlt fehlten sie, und der Server unterschrieb den leeren Vorschlag statt der Auswahl des Managers (24.12.).
 */
import type { VorstandAktionEingabe } from "@/lib/finance/vorstand-aktion-typen";

export function vorstandAktionAnfrage(input: VorstandAktionEingabe, kontext: { saveId: string; seasonId: string; teamId: string; source: string }) {
  return { ...input, ...kontext };
}
