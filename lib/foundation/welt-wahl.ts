"use client";

/**
 * WELT-WAHL (20.12., nur Anzeige): welche Welt (eigene Olympiade oder einer der vier Auslandskontinente) und welche Liga Saisonstand, Spielplan und Bestenliste
 * gerade zeigen. EINE Wahl fuer alle drei Seiten: wer in Aurelien die Tabelle ansieht, findet dort auch Spielplan und Bestenliste. Haelt sich nur im Browser-Tab
 * (sessionStorage), schreibt nie in den Spielstand und gehoert dem Betrachter, nicht dem Team.
 */
import { useCallback, useSyncExternalStore } from "react";

import type { WeltId } from "@/lib/schatten/schatten-anzeige";

export type WeltWahl = { welt: WeltId; stufe: 1 | 2 };

const SCHLUESSEL = "oly-welt-wahl";
const STANDARD: WeltWahl = { welt: "OLY", stufe: 1 };
const WELTEN: readonly WeltId[] = ["OLY", "AUR", "SOL", "BRU", "VES"];

let aktuell: WeltWahl = STANDARD;
let gelesen = false;
const hoerer = new Set<() => void>();

function lese(): WeltWahl {
  if (gelesen) return aktuell;
  gelesen = true;
  try {
    const roh = typeof window !== "undefined" ? window.sessionStorage.getItem(SCHLUESSEL) : null;
    if (roh) {
      const j = JSON.parse(roh) as Partial<WeltWahl>;
      if (j.welt && WELTEN.includes(j.welt)) aktuell = { welt: j.welt, stufe: j.stufe === 2 ? 2 : 1 };
    }
  } catch {
    /* nicht lesbar: Standard */
  }
  return aktuell;
}

function setze(neu: Partial<WeltWahl>): void {
  const alt = lese();
  const naechste: WeltWahl = { welt: neu.welt ?? alt.welt, stufe: neu.stufe ?? alt.stufe };
  if (naechste.welt === alt.welt && naechste.stufe === alt.stufe) return;
  aktuell = naechste;
  try {
    window.sessionStorage.setItem(SCHLUESSEL, JSON.stringify(naechste));
  } catch {
    /* ohne Speicher gilt die Wahl nur bis zum Neuladen */
  }
  hoerer.forEach((h) => h());
}

function abonniere(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}

/** Aktuelle Wahl plus Setzer. `OLY` heisst: die Seite zeigt wie bisher unsere Liga (deren Liga 1/2 steuert die Seite selbst). */
export function useWeltWahl(): [WeltWahl, (neu: Partial<WeltWahl>) => void] {
  const wahl = useSyncExternalStore(abonniere, lese, () => STANDARD);
  const setzer = useCallback((neu: Partial<WeltWahl>) => setze(neu), []);
  return [wahl, setzer];
}
