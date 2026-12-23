/**
 * Wie der letzte „Spieltag abschließen“ gelaufen ist, für `/api/health` (23.12.): von außen sichtbar, ob der Nebenlauf auf dem Server greift.
 * Nur Weg, Dauer und ein fester Grund, keine Namen und keine Spielstandinhalte. Liegt im Speicher des Prozesses (nach einem Neustart leer);
 * `globalThis`, weil Next dieses Modul in mehrere Routen-Bündel packen kann.
 */
export type AbschlussWeg = "vorgerechnet" | "nebenlauf" | "alter-weg";

/** Nur diese festen Sätze gehen nach außen (`/api/health` ist öffentlich): nie Fehlertexte, Namen oder Pfade. */
export type AbschlussGrund =
  | "Nebenlauf abgeschaltet"
  | "Saisonmitte oder Saisonende"
  | "zu wenig Speicher"
  | "Rechen-Thread gescheitert oder zu langsam"
  | "Spielstand nicht lesbar"
  | "Spielstand hat sich während der Rechnung zweimal geändert";

export type LetzterAbschluss = {
  weg: AbschlussWeg;
  /** Was der Klick gedauert hat. */
  dauerSekunden: number;
  /** Nur beim alten Weg: warum. */
  grund: AbschlussGrund | null;
  zeitpunkt: string;
};

const ablage = globalThis as typeof globalThis & { __olyLetzterAbschluss?: LetzterAbschluss };

export function merkeAbschluss(weg: AbschlussWeg, begonnenUm: number, grund: AbschlussGrund | null = null): void {
  ablage.__olyLetzterAbschluss = {
    weg,
    dauerSekunden: Math.round((Date.now() - begonnenUm) / 100) / 10,
    grund,
    zeitpunkt: new Date().toISOString(),
  };
}

export function letzterAbschluss(): LetzterAbschluss | null {
  return ablage.__olyLetzterAbschluss ?? null;
}
