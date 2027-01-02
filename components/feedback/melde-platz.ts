"use client";

/**
 * Platz der Meldeflagge im Seitenkopf (02.01.): die Shell meldet ihr Element an, die Flagge zieht dorthin, statt über „Weiter“
 * zu schweben. Ohne Shell (Login, Einstieg) bleibt sie oben rechts.
 */
let element: HTMLElement | null = null;
const horcher = new Set<() => void>();

export function setzeMeldePlatz(neu: HTMLElement | null) {
  if (neu === element) return;
  element = neu;
  horcher.forEach((h) => h());
}

export function meldePlatzAbonnieren(h: () => void) {
  horcher.add(h);
  return () => void horcher.delete(h);
}

export const meldePlatz = () => element;
