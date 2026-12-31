/**
 * NUR ÜBERNEHMEN, WAS MAN AUCH GESEHEN HAT (31.12.).
 *
 * Der Browser speichert den ganzen Spielstand samt Versionsnummer; an ihr erkennt der Server einen veralteten Stand. Gezielte Schreibwege
 * (Sponsor, Training, Postfach, Formkarten ...) antworten nur mit der neuen Nummer. Wer sie blind übernimmt, gibt sich auch dann als aktuell
 * aus, wenn dazwischen jemand anders geschrieben hat (zweites Fenster, Mitspieler, Hintergrundlauf), und das nächste Speichern überschreibt
 * dessen Fortschritt. Die Nummer gilt deshalb nur, wenn der Server vor dem eigenen Schreiben nicht weiter war als der Browser. Sonst bleibt
 * die alte Nummer stehen und der Stand-Abgleich (`stand-abgleich.ts`) lädt nach.
 *
 * `vorherigeVersion` nennt der Server; ohne sie zählt nur genau ein Schritt (der eigene Schreibvorgang).
 */
let standSchutzAn = true;

/** Server-Notschalter `OLY_BROWSER_STAND_SCHUTZ=aus` (kommt mit dem Versions-Abgleich): jede neuere Nummer gilt wieder, wie vor dem 31.12. */
export function setzeStandSchutz(an: boolean): void {
  standSchutzAn = an;
}

export function uebernimmServerVersion<T extends number | null | undefined>(
  aktuell: T,
  neu: number | null | undefined,
  vorherigeVersion?: number | null,
): T | number {
  if (neu == null) return aktuell;
  const stand = aktuell ?? 0;
  if (neu <= stand) return aktuell;
  if (!standSchutzAn) return neu;
  const nichtsVerpasst = vorherigeVersion != null ? vorherigeVersion <= stand : neu === stand + 1;
  return nichtsVerpasst ? neu : aktuell;
}

/**
 * Ein wartendes Speichern darf auf die zuletzt bestätigte eigene Version gehoben werden, aber nie ein Stand von vor dem letzten Laden:
 * dessen Inhalt kennt das Geladene nicht.
 */
export function versionFuerWartendesSpeichern(input: { stand: number; bestaetigt: number; geladen: number }): number {
  return input.stand < input.geladen ? input.stand : Math.max(input.stand, input.bestaetigt);
}
