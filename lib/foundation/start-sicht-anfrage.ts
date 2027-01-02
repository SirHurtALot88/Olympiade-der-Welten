/** „Deine Woche“ auf Anfrage: die Assistentin auf anderen Seiten führt dorthin, wo ihre Grenzen stehen (Muster `seiten-reiter-anfrage`). */
let offen = false;
const hoerer = new Set<() => void>();

export function fordereStartSichtAn() {
  if (hoerer.size > 0) hoerer.forEach((h) => h());
  else offen = true;
}

export function holeStartSicht(): boolean {
  const war = offen;
  offen = false;
  return war;
}

export function hoereAufStartSicht(fn: () => void): () => void {
  hoerer.add(fn);
  return () => {
    hoerer.delete(fn);
  };
}
