/**
 * KOPFZEILE IM LAUFENDEN DRAFT (Chris, 02.01.: „beim draft passt oben die kaderstärke nicht! sieht man an der tafel“).
 * Während des Drafts kennt nur die Draft-Seite alle Picks (Rosters des Spielstands laufen ihr nach). Sie meldet den Gesamtrang aus
 * DERSELBEN Rechnung wie die Tafel „Meine Kaderstärke“, die Kopfkachel liest ihn von hier. Ohne laufenden Draft: leer.
 */
import { useSyncExternalStore } from "react";

import type { LigaStaerken } from "@/lib/market/transfermarkt-kaderstaerke";

export type DraftKopfRang = { teamId: string; rang: number };

let stand: DraftKopfRang | null = null;
const hoerer = new Set<() => void>();

export function setzeDraftKopfRang(neu: DraftKopfRang | null): void {
  if (stand?.teamId === neu?.teamId && stand?.rang === neu?.rang) return;
  stand = neu;
  hoerer.forEach((h) => h());
}

/** Gesamtrang in der Liga: Summe der Disziplin-Stärken der Tafel, Rang 1 ist der beste. `null` ohne Zeile des Teams. */
export function gesamtRangAusStaerken(staerken: LigaStaerken, teamId: string): number | null {
  const summe = (zeile: Record<string, number>) => Object.values(zeile).reduce((a, b) => a + b, 0);
  const eigene = staerken[teamId];
  if (!eigene) return null;
  const wert = summe(eigene);
  return 1 + Object.entries(staerken).filter(([id, z]) => id !== teamId && summe(z) > wert + 1e-9).length;
}

const abonniere = (h: () => void) => {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
};

export function useDraftKopfRang(teamId: string): number | null {
  const wert = useSyncExternalStore(abonniere, () => stand, () => null);
  return wert && wert.teamId === teamId ? wert.rang : null;
}
