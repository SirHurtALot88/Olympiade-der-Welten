/**
 * Welches Spiel der Start am PC holt (`scripts/lokal/abgleich.ts`). Chris, 25.12.: „die auswahl soll einfach immer 1 wählen“ -
 * keine Frage, kein Countdown. Nummer 1 ist der Stand, den der Server zuletzt geändert hat (`spieleFuerPc` sortiert danach);
 * `--spiel <id>` geht vor.
 */
export function spielFuerStart<T extends { saveId: string }>(spiele: T[], gewuenscht?: string): T | undefined {
  return spiele.find((s) => s.saveId === gewuenscht) ?? spiele[0];
}
