/**
 * Läuft gerade der Kindprozess des Abschluss-Nebenlaufs? An `globalThis`, weil der Server jede Route einzeln baut. Der Draft rechnet dann
 * nicht vor (`lib/draft/draft-vorrechnen.ts`): beides zusammen (rund 1,2 GB plus 0,5 GB) passt nicht sicher auf den 3,7-GB-Server.
 */
const marke = ((globalThis as Record<symbol, unknown>)[Symbol.for("oly.abschlussKind")] ??= { laufend: 0 }) as { laufend: number };

const nebenher = ((globalThis as Record<symbol, unknown>)[Symbol.for("oly.nebenKinder")] ??= new Set<() => void>()) as Set<() => void>;

/** Ein entbehrlicher Kindprozess (reine Anzeige, z. B. Rang am Saisonende): der Abschluss beendet ihn, bevor er den Speicher prüft. */
export function meldeEntbehrlichesKind(beende: () => void): () => void {
  nebenher.add(beende);
  return () => void nebenher.delete(beende);
}

export function beendeEntbehrlicheKinder(): void {
  for (const beende of [...nebenher]) beende();
  nebenher.clear();
}

/** Beim Start des Kindprozesses aufrufen; die Rückgabe meldet sein Ende. */
export function meldeAbschlussKind(): () => void {
  marke.laufend += 1;
  let offen = true;
  return () => {
    if (!offen) return;
    offen = false;
    marke.laufend -= 1;
  };
}

export function abschlussKindLaeuft(): boolean {
  return marke.laufend > 0;
}
