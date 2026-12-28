/**
 * Zähler des Markt-Vorrats (`markt-vorrat.ts`) für `/api/health`, weil ins Server-Log niemand kommt. NUR Zahlen, keine Spieldaten.
 * Seit dem Start des Prozesses; an `globalThis`, weil `server.ts` und die Next-Routen Module getrennt laden.
 */
export type MarktVorratStand = {
  /** Läufe, deren Ergebnis bereit lag. */
  vorgerechnet: number;
  /** Klicks, die einen Vorrat übernommen haben. */
  uebernommen: number;
  /** Nicht gestartet, weil zu wenig Speicher frei war (je Spielstand-Fassung einmal). */
  ausgelassenSpeicher: number;
  /** Während des Laufs beendet, weil der Speicher unter die Abbruchgrenze fiel. */
  abgebrochenSpeicher: number;
  /** Beendet, weil sich der Stand änderte oder eine andere Rechnung den Platz brauchte. */
  abgebrochenSonst: number;
  /** Fehler im Kindprozess, auch wenn seine Heap-Grenze nicht reichte. */
  gescheitert: number;
  /** Spitzenbedarf des Kindprozesses (RSS) im letzten Lauf und der höchste seit dem Start. */
  letzteSpitzeMb: number | null;
  hoechsteSpitzeMb: number | null;
  /** Wenigster freier Arbeitsspeicher, während zuletzt gerechnet wurde. */
  letzterTiefststandFreiMb: number | null;
  /** Größe des zuletzt übergebenen Stands und die Startschwelle, die daraus folgte. */
  letzterStandMb: number | null;
  letzteSchwelleMb: number | null;
};

const geteilt = globalThis as typeof globalThis & { __olyMarktVorratStand?: MarktVorratStand };

export const marktVorratStand: MarktVorratStand = (geteilt.__olyMarktVorratStand ??= {
  vorgerechnet: 0,
  uebernommen: 0,
  ausgelassenSpeicher: 0,
  abgebrochenSpeicher: 0,
  abgebrochenSonst: 0,
  gescheitert: 0,
  letzteSpitzeMb: null,
  hoechsteSpitzeMb: null,
  letzterTiefststandFreiMb: null,
  letzterStandMb: null,
  letzteSchwelleMb: null,
});
