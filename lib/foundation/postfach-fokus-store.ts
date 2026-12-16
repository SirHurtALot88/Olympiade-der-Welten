/**
 * Kleiner Speicher: welche Meldung soll das Postfach beim nächsten Öffnen anzeigen? Die Leertaste (Scope-Hook, Sprung zur
 * roten Pflicht-Meldung) und das Postfach teilen sich diesen Wunsch, ohne dass einer den anderen kennt (16.12.).
 * Der Wunsch wird vom Postfach genau einmal abgeholt (`nimmPostfachFokus`), nie dauerhaft festgehalten.
 */
let wunsch: string | null = null;
const hoerer = new Set<() => void>();

export function setzePostfachFokus(itemId: string | null): void {
  if (wunsch === itemId) return;
  wunsch = itemId;
  hoerer.forEach((fn) => fn());
}

export function getPostfachFokus(): string | null {
  return wunsch;
}

/** Holt den Wunsch ab und löscht ihn. */
export function nimmPostfachFokus(): string | null {
  const aktuell = wunsch;
  wunsch = null;
  return aktuell;
}

export function abonnierePostfachFokus(fn: () => void): () => void {
  hoerer.add(fn);
  return () => {
    hoerer.delete(fn);
  };
}
