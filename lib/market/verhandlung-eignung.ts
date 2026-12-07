import { erwartetePp } from "@/lib/market/transfermarkt-sicht";

/**
 * „Hockey · erwartete PP je Einsatz“ im Verhandlungstisch der Verlängerung (Mockup): die beste Disziplin des EIGENEN Spielers (kein Nebel,
 * die Eignung ist exakt) und die erwartete PP dazu. Dieselbe Näherung `erwartetePp` wie in der Kauf-Zeile des Markts („≈“), keine zweite
 * Umrechnung. Gleichstand entscheidet die Reihenfolge der Disziplinen im Spieler, wie bei der Bühnen-Kulisse.
 */
export type VerhandlungEignung = { disziplinId: string; disziplinName: string; eignung: number; pp: number };

export function besteEignungMitPp(
  ratings: Record<string, number | null | undefined> | null | undefined,
  disziplinNamen: Record<string, string>,
): VerhandlungEignung | null {
  const beste = Object.entries(ratings ?? {})
    .filter((e): e is [string, number] => typeof e[1] === "number" && Number.isFinite(e[1]))
    .sort((a, b) => b[1] - a[1])[0];
  if (!beste) return null;
  const pp = erwartetePp(Math.round(beste[1]));
  if (pp == null) return null;
  return { disziplinId: beste[0], disziplinName: disziplinNamen[beste[0]] ?? beste[0], eignung: beste[1], pp };
}
