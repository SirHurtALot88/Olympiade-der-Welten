/**
 * REITER AUF WUNSCH (Suche, 2.1.): die Suche öffnet eine Seite gleich auf einem Reiter. Seiten merken ihre Reiter mit `useSeitenStand`;
 * derselbe Schlüssel nimmt hier einen Wunsch an, die Seite braucht dafür keinen eigenen Code. Ein Schlüssel ohne Zusatz
 * („marketing:ansicht“) gilt auch für seine Unterschlüssel („marketing:ansicht:season-2:1“).
 * Ein Wunsch, den keine Seite abholt, verfällt nach kurzer Zeit und wirkt nicht später überraschend.
 */
export const REITER_WUNSCH_DAUER_MS = 15_000;

type Wunsch = { wert: unknown; bis: number };
type Hoerer = { schluessel: string; setze: (wert: unknown) => void };

const offen = new Map<string, Wunsch>();
const hoerer = new Set<Hoerer>();

const passt = (wunsch: string, schluessel: string) => schluessel === wunsch || schluessel.startsWith(`${wunsch}:`);

export function wuenscheReiter(schluessel: string, wert: unknown): void {
  const offene = [...hoerer].filter((h) => passt(schluessel, h.schluessel));
  if (offene.length > 0) {
    offen.delete(schluessel);
    offene.forEach((h) => h.setze(wert));
    return;
  }
  offen.set(schluessel, { wert, bis: Date.now() + REITER_WUNSCH_DAUER_MS });
}

/** Liest einen wartenden Wunsch, ohne ihn zu verbrauchen (der Startwert-Rechner darf doppelt laufen). */
export function leseReiterWunsch<T>(schluessel: string): T | undefined {
  for (const [name, wunsch] of offen) {
    if (passt(name, schluessel) && wunsch.bis >= Date.now()) return wunsch.wert as T;
  }
  return undefined;
}

/** Die offene Seite meldet sich an; ein wartender Wunsch ist damit abgeholt. Rückgabe meldet ab. */
export function hoereAufReiterWunsch(schluessel: string, setze: (wert: unknown) => void): () => void {
  const wartend = leseReiterWunsch(schluessel);
  for (const name of offen.keys()) {
    if (passt(name, schluessel)) offen.delete(name);
  }
  if (wartend !== undefined) setze(wartend);
  const eintrag = { schluessel, setze };
  hoerer.add(eintrag);
  return () => void hoerer.delete(eintrag);
}
