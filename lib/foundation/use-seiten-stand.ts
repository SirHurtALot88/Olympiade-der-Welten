"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

import { hoereAufReiterWunsch, leseReiterWunsch } from "@/lib/foundation/reiter-wunsch";
import { leseSeitenWert, meldeSeitenWert } from "@/lib/foundation/seiten-stand";

/**
 * Wie `useState`, aber nach „Zurück“ steht der Wert wieder so da, wie man die Seite verlassen hat (siehe `seiten-stand.ts`).
 * Für Reiter, Blatt, Auswahl, Sortierung und Filter einer Seite, die man über ein Spieler- oder Teamprofil verlassen kann.
 * Der Wert muss JSON-artig sein (Text, Zahl, Wahrheitswert, null, einfache Objekte). `schluessel` ist je Seite und Feld eindeutig.
 */
export function useSeitenStand<T>(schluessel: string, start: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [wert, setWert] = useState<T>(() => {
    const gewuenscht = leseReiterWunsch<T>(schluessel);
    if (gewuenscht !== undefined) return gewuenscht;
    const gemerkt = leseSeitenWert<T>(schluessel);
    if (gemerkt !== undefined) return gemerkt;
    return typeof start === "function" ? (start as () => T)() : start;
  });
  const aktuell = useRef(wert);
  useEffect(() => {
    aktuell.current = wert;
  }, [wert]);
  useEffect(() => meldeSeitenWert(() => [schluessel, aktuell.current]), [schluessel]);
  // Reiter auf Wunsch der Suche (`reiter-wunsch.ts`).
  useEffect(() => hoereAufReiterWunsch(schluessel, (neu) => setWert(neu as T)), [schluessel]);
  return [wert, setWert];
}
