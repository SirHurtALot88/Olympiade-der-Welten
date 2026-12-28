/**
 * ZEITFAHR-STRECKEN IM VORRAT (28.12.): nur die Ablage. Befüllt wird sie von `zeitfahren-strecken-vorrechnen.ts`, gelesen vom Node-Runner.
 *
 * Schlüssel sind sämtliche Argumente der Streckensuche (`zfHStreckeHolen`, arena-engine/61-09), Werte ihr Ergebnis. Passt ein Schlüssel nicht,
 * sucht der Motor wie ohne Vorrat: falsch werden kann nichts, nur langsam. Liegt nur im Arbeitsspeicher (rund 200 KB je Spieltag).
 */
type Vorrat = { strecken: Map<string, unknown>; abbrechen: (() => void) | null };

/** Zwei Spieltage mit je 40 Teams und Fehlversuchen passen hinein, älteste fallen zuerst heraus. */
const HOECHSTENS = 500;

// An `globalThis`, weil `server.ts` und die Next-Routen Module getrennt laden.
const geteilt = globalThis as typeof globalThis & { __olyZfStreckenVorrat?: Vorrat };
const vorrat = (geteilt.__olyZfStreckenVorrat ??= { strecken: new Map(), abbrechen: null });

export function merkeZfStrecke(schluessel: string, strecke: unknown): void {
  vorrat.strecken.delete(schluessel);
  vorrat.strecken.set(schluessel, strecke);
  while (vorrat.strecken.size > HOECHSTENS) vorrat.strecken.delete(vorrat.strecken.keys().next().value as string);
}

/** Alles, was da ist, in der Form für den Auftrag an den Worker; `undefined`, solange nichts da ist. */
export function zfStreckenFuerAuftrag(): Record<string, unknown> | undefined {
  return vorrat.strecken.size ? Object.fromEntries(vorrat.strecken) : undefined;
}

export function zfStreckenAnzahl(): number {
  return vorrat.strecken.size;
}

export function leereZfStreckenVorrat(): void {
  vorrat.strecken.clear();
}

/** Der laufende Vorrechen-Worker meldet hier, wie man ihn anhält. */
export function meldeZfVorrechnen(abbrechen: (() => void) | null): void {
  vorrat.abbrechen = abbrechen;
}

/** Das echte Rennen beginnt: nicht zweimal nebeneinander rechnen. Schon Gefundenes bleibt liegen. */
export function halteZfVorrechnenAn(): void {
  vorrat.abbrechen?.();
}
