/**
 * ZEITFAHR-STRECKEN IM VORRAT (28.12.): nur die Ablage. Befüllt wird sie von `zeitfahren-strecken-vorrechnen.ts`, gelesen vom Node-Runner.
 *
 * Schlüssel sind sämtliche Argumente der Streckensuche (`zfHStreckeHolen`, arena-engine/61-09), Werte ihr Ergebnis. Passt ein Schlüssel nicht,
 * sucht der Motor wie ohne Vorrat: falsch werden kann nichts, nur langsam. Liegt nur im Arbeitsspeicher (rund 200 KB je Spieltag).
 */
type Vorrat = { strecken: Map<string, unknown>; anhalten: (() => Promise<void>) | null; rennen: number };

/** Zwei Spieltage mit je 40 Teams und Fehlversuchen passen hinein, älteste fallen zuerst heraus. */
const HOECHSTENS = 500;

// An `globalThis`, weil `server.ts` und die Next-Routen Module getrennt laden.
const geteilt = globalThis as typeof globalThis & { __olyZfStreckenVorrat?: Vorrat };
const vorrat = (geteilt.__olyZfStreckenVorrat ??= { strecken: new Map(), anhalten: null, rennen: 0 });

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

/** Der laufende Vorrechen-Worker meldet hier, wie man ihn anhält. Das Versprechen erfüllt sich, wenn er steht. */
export function meldeZfVorrechnen(anhalten: (() => Promise<void>) | null): void {
  vorrat.anhalten = anhalten;
}

/** Wie oft schon ein echtes Rennen begonnen hat. Ein Vorrechnen, das älter ist, hat sich erledigt und fängt nicht (neu) an. */
export function zfRennenZaehler(): number {
  return vorrat.rennen;
}

/**
 * Das echte Rennen beginnt: nicht zweimal nebeneinander rechnen. Der Worker rechnet die Strecke, an der er gerade ist, noch fertig (höchstens
 * ein paar Sekunden), dann steht er; alles Gefundene liegt im Vorrat. Ein noch wartender Lauf sagt ab.
 */
export async function halteZfVorrechnenAn(): Promise<void> {
  vorrat.rennen += 1;
  await vorrat.anhalten?.();
}
