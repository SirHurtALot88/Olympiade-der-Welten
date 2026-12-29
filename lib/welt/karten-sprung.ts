/**
 * Sprung von einer anderen Seite auf die Weltkarte („Heimat: Nachtburg“ im Teamprofil). Die Karte wird erst beim Öffnen
 * aufgebaut, deshalb liegt das Ziel kurz hier und wird von ihr genau einmal abgeholt.
 */
let ziel: string | null = null;

export function merkeKartenZiel(ortId: string): void {
  ziel = ortId;
}

export function holeKartenZiel(): string | null {
  const gemerkt = ziel;
  ziel = null;
  return gemerkt;
}
