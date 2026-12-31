/**
 * WELCHE DISZIPLIN DIE ARENA ZEIGTE (31.12.): nach „Weiter zu Disziplin 2“ und Neuladen stand wieder Disziplin 1 da, weil beim Abgeben
 * beide Seiten schon gebucht sind und der Spielstand nicht weiss, was angeschaut wurde. `sessionStorage`, je Tab: zu zweit merkt sich
 * jeder Browser seine eigene Stelle. Reine Anzeige.
 */
const SCHLUESSEL = "oly-arena-disziplin";

function speicher(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Die zuletzt gezeigte Disziplin dieses Spieltags, sonst `null`. */
export function leseArenaDisziplin(spieltag: string): string | null {
  try {
    const wert = JSON.parse(speicher()?.getItem(SCHLUESSEL) ?? "null") as { spieltag?: string; disziplinId?: string } | null;
    return wert?.spieltag === spieltag ? (wert.disziplinId ?? null) : null;
  } catch {
    return null;
  }
}

export function merkeArenaDisziplin(spieltag: string, disziplinId: string): void {
  try {
    speicher()?.setItem(SCHLUESSEL, JSON.stringify({ spieltag, disziplinId }));
  } catch {
    // Voller oder gesperrter Speicher: dann faengt die Arena wie bisher an.
  }
}
