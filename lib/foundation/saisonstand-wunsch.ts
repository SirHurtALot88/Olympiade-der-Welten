/**
 * SPRUNG „Dein Weg“ → Saisonstand (30.12., nur Anzeige): der Link im Fuß von „Dein Weg“ merkt, dass der Saisonstand gleich auf
 * „Erwartet“ und in dieser Liga öffnen soll. Gilt genau einmal, schreibt nichts in den Spielstand.
 */
let wunsch: { liga: 1 | 2 } | null = null;

export function wuenscheErwarteteTabelle(liga: 1 | 2): void {
  wunsch = { liga };
}

export function leseSaisonstandWunsch(): { liga: 1 | 2 } | null {
  return wunsch;
}

export function loescheSaisonstandWunsch(): void {
  wunsch = null;
}
