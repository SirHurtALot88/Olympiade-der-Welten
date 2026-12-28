/**
 * PRESSE: die Sätze zu „Er packt aus“ (28.12.). „sagt“ heißt wahr: der Grund stimmt immer. Nie Moral, Potenzial, Summen oder Leiden,
 * und kein Fürwort, wo das Geschlecht nicht bekannt ist. Client-tauglich (nur Strings), Brief und Zeitung lesen dieselbe Liste.
 */
import type { PresseGrund } from "@/lib/morale/presse-kern";

export const PRESSE_ZITATE: Record<PresseGrund, readonly string[]> = {
  einsaetze: [
    "Ich sitze draußen, während Schwächere spielen.",
    "Wer weniger kann, darf hier öfter ran.",
    "Ich will spielen und nicht zuschauen.",
    "Die Aufstellung verstehe ich schon lange nicht mehr.",
  ],
  gehalt: [
    "Hier verdient ein Schwächerer mehr als ich.",
    "Beim Geld stimmt die Reihenfolge in diesem Kader nicht.",
    "Ich frage mich, was Leistung hier noch wert ist.",
    "Andere bekommen mehr, obwohl sie weniger bringen.",
  ],
  wort: [
    "Hier zählt ein Versprechen nichts.",
    "Man hat mir etwas zugesagt und nicht gehalten.",
    "Auf ein Wort aus dieser Führung baue ich nicht mehr.",
    "Versprochen war es, passiert ist nichts.",
  ],
};
