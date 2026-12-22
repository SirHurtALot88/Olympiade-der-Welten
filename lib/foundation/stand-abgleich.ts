/**
 * EIN ABGLEICH FUER ALLE SEITEN (Rundgang 4, N1): Draft, Spieltag, Saisonwechsel und andere Server-Aktionen schreiben den
 * Spielstand, ohne dass die Shell davon erfaehrt — bis zum Neuladen standen dann alte Kasse, alter Kader und „Noch keine
 * Wertung“ da. Statt jede Seite einzeln nachzuruesten, fragt die Shell die kleine Versionsroute und laedt nach, sobald der
 * Server weiter ist als der eigene Stand.
 *
 * Nachgeladen wird erst, wenn der Server zwei Abfragen lang RUHIG ist (waehrend die KI draftet, aendert sich der Stand
 * sekuendlich; jedes Mal 15 MB zu holen wuerde die Seite bremsen) und je Server-Version hoechstens einmal.
 */
export const STAND_ABGLEICH_TAKT_MS = 3_000;

export type StandAbgleichLage = {
  serverVersion: number;
  clientVersion: number;
  /** Server-Version der vorigen Abfrage, `null` bei der ersten. */
  vorherServerVersion: number | null;
  /** Fuer welche Server-Version zuletzt nachgeladen wurde. */
  nachgeladenFuer: number | null;
  /** Eigenes Speichern oder Laden laeuft oder steht an: nie dazwischenfunken. */
  beschaeftigt: boolean;
};

export function sollStandNachladen(lage: StandAbgleichLage): boolean {
  if (lage.beschaeftigt) return false;
  if (!(lage.serverVersion > lage.clientVersion)) return false;
  if (lage.vorherServerVersion !== lage.serverVersion) return false;
  return lage.nachgeladenFuer !== lage.serverVersion;
}

const pausen = new Set<symbol>();

/** Seiten, die den Server selbst in kurzem Takt bewegen und ihren Stand selbst fuehren (laufender Draft), setzen den Abgleich aus. */
export function pausiereStandAbgleich(): () => void {
  const marke = Symbol("stand-abgleich-pause");
  pausen.add(marke);
  return () => {
    pausen.delete(marke);
  };
}

export function istStandAbgleichPausiert(): boolean {
  return pausen.size > 0;
}
