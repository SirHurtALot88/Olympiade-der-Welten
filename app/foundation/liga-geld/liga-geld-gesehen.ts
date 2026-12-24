"use client";

/** „Geld in der Liga“ ist der erste Schritt am Start: einmal je Spielstand und Team, im Browser gemerkt (reine Anzeige, nichts im Spielstand). */
import { useCallback, useSyncExternalStore } from "react";

const hoerer = new Set<() => void>();
const gemerkt = new Set<string>();
const speicherName = (schluessel: string) => `oly.liga-geld.gesehen:${schluessel}`;

function lies(schluessel: string): boolean {
  if (gemerkt.has(schluessel)) return true;
  try {
    return window.localStorage.getItem(speicherName(schluessel)) === "1";
  } catch {
    return false;
  }
}

export function useLigaGeldGesehen(schluessel: string): readonly [boolean, () => void] {
  const gesehen = useSyncExternalStore(
    (neu) => {
      hoerer.add(neu);
      return () => hoerer.delete(neu);
    },
    () => lies(schluessel),
    () => false,
  );
  const merke = useCallback(() => {
    gemerkt.add(schluessel);
    try {
      window.localStorage.setItem(speicherName(schluessel), "1");
    } catch {
      // Ohne Speicher gilt es für diese Sitzung.
    }
    hoerer.forEach((h) => h());
  }, [schluessel]);
  return [gesehen, merke] as const;
}
