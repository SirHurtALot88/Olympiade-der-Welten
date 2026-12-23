"use client";

import { useEffect, useState } from "react";

import type { MeinRaum } from "@/lib/room/meine-raeume";
import { gespeicherteSitze, RAUM_SITZE_HEADER, sitzeAlsHeader } from "@/lib/room/raum-sitze";

/** Offene Raeume, in denen dieser Browser noch einen Sitzplatz hat (nach Schliessen des Browsers der Weg zurueck). */
export function useMeineRaeume(): MeinRaum[] {
  const [raeume, setRaeume] = useState<MeinRaum[]>([]);

  useEffect(() => {
    let abgebrochen = false;
    let sitze;
    try {
      sitze = gespeicherteSitze(window.localStorage);
    } catch {
      return undefined;
    }
    if (sitze.length === 0) return undefined;
    fetch("/api/raum/meine", { cache: "no-store", headers: { [RAUM_SITZE_HEADER]: sitzeAlsHeader(sitze) } })
      .then((antwort) => (antwort.ok ? antwort.json() : null))
      .then((daten: { raeume?: MeinRaum[] } | null) => {
        if (!abgebrochen && daten?.raeume) setRaeume(daten.raeume);
      })
      .catch(() => {
        /* Ohne Antwort bleibt die Startseite wie sie ist. */
      });
    return () => {
      abgebrochen = true;
    };
  }, []);

  return raeume;
}
