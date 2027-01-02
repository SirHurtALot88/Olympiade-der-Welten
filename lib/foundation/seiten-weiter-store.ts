/**
 * EIN „WEITER“ JE SEITE (Chris, 02.01.: „oben rechts steht der Button für weiter und darunter nochmal einer“). Eine Seite mit eigenem
 * nächsten Schritt baut keinen Knopf in den Inhalt, sie meldet ihn hier (`<SeitenWeiter />`); der Knopf oben rechts zeigt und löst ihn aus.
 * Muster wie `einsatzliste-abgabe-store.ts`. Wächter: `tests/weiter-nur-einmal.test.ts`.
 */
export type SeitenWeiterEintrag = {
  label: string;
  title: string;
  statusClass: string;
  gesperrt?: boolean;
  busy?: boolean;
  /** Kennung für Skripte: steht als `data-ziel` am Knopf oben rechts. */
  ziel?: string;
  onClick: () => void;
};

let aktuell: SeitenWeiterEintrag | null = null;
const hoerer = new Set<() => void>();

export const getSeitenWeiter = () => aktuell;

export function setSeitenWeiter(wert: SeitenWeiterEintrag | null): void {
  aktuell = wert;
  hoerer.forEach((fn) => fn());
}

export function abonniereSeitenWeiter(fn: () => void): () => void {
  hoerer.add(fn);
  return () => {
    hoerer.delete(fn);
  };
}
