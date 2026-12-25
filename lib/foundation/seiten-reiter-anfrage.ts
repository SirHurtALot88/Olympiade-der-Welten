/**
 * REITER AUF ANFRAGE (25.12.): der geführte Ablauf oeffnet eine Seite gleich auf dem richtigen Reiter (Finanzen: Arena, Marketing:
 * Markenbotschafter oder Werbung) und das Fenster eines Saisonstart-Schritts. Gleiches Muster wie `office-reiter-anfrage.ts`: die Seite holt die Anfrage beim Mounten ab und hoert, solange sie offen ist.
 */
export type SeitenReiter = { finanzen: "arena"; marketing: "botschafter" | "marketing"; saisonstart: "verein" | "mannschaft" };

const offen: Partial<SeitenReiter> = {};
const hoerer: { [S in keyof SeitenReiter]: Set<(reiter: SeitenReiter[S]) => void> } = { finanzen: new Set(), marketing: new Set(), saisonstart: new Set() };

export function fordereSeitenReiterAn<S extends keyof SeitenReiter>(seite: S, reiter: SeitenReiter[S]) {
  if (hoerer[seite].size > 0) hoerer[seite].forEach((h) => h(reiter));
  else offen[seite] = reiter;
}

/** Holt eine wartende Anfrage ab und hoert auf neue; gibt die Abmeldung zurueck. */
export function hoereAufSeitenReiter<S extends keyof SeitenReiter>(seite: S, fn: (reiter: SeitenReiter[S]) => void): () => void {
  const wartend = offen[seite];
  delete offen[seite];
  if (wartend) fn(wartend);
  hoerer[seite].add(fn);
  return () => {
    hoerer[seite].delete(fn);
  };
}
