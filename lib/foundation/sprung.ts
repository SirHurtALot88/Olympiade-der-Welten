/**
 * SPRUNG-KARTE (Konzept Spielfluss 02.01., Chris: „genau die passende Stelle“): ein Klick auf eine Zahl nennt sein ZIEL, die
 * Spielhülle führt hin und merkt die MARKE (Filter bzw. hervorgehobene Stelle), die die Zielseite liest. Erweitert den Ruf aus
 * `profil-ruf.ts`. Reine Anzeige: das Ziel zeigt nur, was die Seite ohnehin zeigt, der Scouting-Nebel gilt dort wie immer.
 */
import { useSyncExternalStore } from "react";

import type { PlayerProfileTabId } from "@/lib/foundation/player-profile-service";

export const SPRUNG_EREIGNIS = "oly:sprung";

export type ProfilMarke = {
  /** Reiter „Leistung“: nur Einsätze dieses Bereichs. */
  bereich?: "pow" | "spe" | "men" | "soc";
  /** Reiter „Leistung“: nur Einsätze dieser Disziplin. */
  disziplinId?: string;
  /** Reiter „Leistung“: diesen Spieltag aufklappen. */
  spieltag?: number;
  /** Stelle auf der Zielseite, die markiert wird (`[data-sprung="…"]`). */
  stelle?: string;
};

export type SprungZiel =
  | ({ art: "profil"; playerId: string; reiter: PlayerProfileTabId } & ProfilMarke)
  /** Trainingsseite des eigenen Teams, dieser Spieler aufgeklappt. */
  | { art: "training"; playerId: string };

export function springe(ziel: SprungZiel): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<SprungZiel>(SPRUNG_EREIGNIS, { detail: ziel }));
}

/* ---------------------------------------------------------------- gemerktes Ziel */
let gemerkt: SprungZiel | null = null;
const hoerer = new Set<() => void>();

export function merkeSprung(ziel: SprungZiel | null): void {
  gemerkt = ziel;
  for (const h of hoerer) h();
}

function abonniere(h: () => void) {
  hoerer.add(h);
  return () => void hoerer.delete(h);
}

/** Das zuletzt angesprungene Ziel; die Zielseite prüft selbst, ob es zu ihr gehört. */
export function useSprungZiel(): SprungZiel | null {
  return useSyncExternalStore(abonniere, () => gemerkt, () => null);
}

/** Wo eine Marke `stelle` auf der Zielseite liegt. Alles andere gilt als Attributname (`data-attribut`). */
export function stellenSelektor(stelle: string): string {
  const feste: Record<string, string> = {
    staerke: '[data-testid="entwicklung-kachel-staerke"]',
    marktwert: '[data-testid="spielerprofil-marktwert"]',
    gehalt: '[data-testid="spielerprofil-gehalt"]',
    moral: '[data-testid="spielerprofil-charakter-moral"], [data-testid="spielerprofil-charakter-aussen"]',
    form: '[data-sprung="form"]',
  };
  return feste[stelle] ?? `[data-attribut="${stelle.replace(/[^a-z_-]/gi, "")}"]`;
}
