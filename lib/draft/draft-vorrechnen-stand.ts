/**
 * Zähler des Vorrechnens für Protokoll und `/api/health`. Eigene Datei ohne Abhängigkeiten, damit der Healthcheck nicht die KI lädt;
 * an `globalThis`, weil der Server jede Route einzeln baut.
 */
export type DraftVorrechnungStand = {
  getroffen: number;
  gerechnet: number;
  /** Fertig vorgerechnete KI-Züge, die der echte Lauf übernommen hat. */
  uebernommen: number;
  /** Warum zuletzt nicht vorgerechnet wurde: `speicher:612MB` bzw. `heap:410MB` (freie MB). Keine Spielerdaten. */
  letzterAusfall: string | null;
};

export const draftVorrechnungStand: DraftVorrechnungStand = ((globalThis as Record<symbol, unknown>)[Symbol.for("oly.draftVorrechnungStand")] ??= {
  getroffen: 0,
  gerechnet: 0,
  uebernommen: 0,
  letzterAusfall: null,
}) as DraftVorrechnungStand;
