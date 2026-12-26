/**
 * Kleiner Speicher (Muster `arena-takt-store.ts`): solange die Seite „Die Besten“ offen ist, trägt die eine Kopfzeile der App ihren
 * Titel, ihre Woche und ihre Hauptaktion (Mockup saison-26-12, Ansicht 1). So gibt es nur einen Weiter-Knopf und die Leertaste
 * führt genau dorthin, wohin der Knopf zeigt. Gilt für das Team, das die Seite zeigt.
 */
export type BestenKopf = {
  spieltag: number | null;
  saisonNr: number;
  woche: number;
  /** Alle Wochen der Saison in Reihenfolge; `pause` = Vorbereitung, Winterpause, Nachbereitung. */
  wochen: Array<{ nr: number; pause: boolean }>;
  onWeiter: () => void;
};

let aktuell: BestenKopf | null = null;
const hoerer = new Set<() => void>();

export function getBestenKopf(): BestenKopf | null {
  return aktuell;
}

export function setBestenKopf(wert: BestenKopf | null): void {
  aktuell = wert;
  hoerer.forEach((fn) => fn());
}

export function abonniereBestenKopf(fn: () => void): () => void {
  hoerer.add(fn);
  return () => {
    hoerer.delete(fn);
  };
}
