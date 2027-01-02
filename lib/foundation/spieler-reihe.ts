"use client";

/**
 * DIE LISTE, AUS DER MAN KAM (Chris, 02.01.): Wer aus Kader, Markt oder Suche ein Profil öffnet, blättert mit ↑/↓ durch GENAU diese
 * Liste. Gemerkt wird beim Klick bzw. Enter außerhalb des Profils: die Spieler-Kennungen des nächsten Behälters um das angeklickte
 * Element, in Anzeige-Reihenfolge (also auch gefiltert und sortiert). Ohne Liste blättert das Profil wie bisher durch den Kader.
 * Nur im Speicher; nach einem Neuladen gilt wieder der Kader.
 */
import { useEffect } from "react";

const ZEILE = "[data-player-id], [data-spieler-id]";

let reihe: string[] = [];

export function kennungenAus(zeilen: Iterable<{ getAttribute(name: string): string | null }>): string[] {
  const ids: string[] = [];
  for (const zeile of zeilen) {
    const id = zeile.getAttribute("data-player-id") ?? zeile.getAttribute("data-spieler-id");
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

function reiheUm(ziel: Element): string[] {
  for (let el: Element | null = ziel.parentElement; el && el !== document.body; el = el.parentElement) {
    const ids = kennungenAus(el.querySelectorAll(ZEILE));
    if (ids.length > 1) return ids;
  }
  return [];
}

/** Die gemerkte Liste, wenn der Spieler darin steht, sonst `ersatz`. */
export function blaetterReihe(playerId: string, ersatz: string[], gemerkt: string[] = reihe): string[] {
  return gemerkt.includes(playerId) ? gemerkt : ersatz;
}

export function useSpielerReiheMerken(imProfil: boolean): void {
  useEffect(() => {
    if (imProfil) return undefined;
    const merke = (event: Event) => {
      if (event.type === "keydown" && (event as KeyboardEvent).key !== "Enter") return;
      const ziel = event.target instanceof Element ? event.target : null;
      // Ein Dialog (Kurzprofil, Nachfrage) ist nur ein Zwischenschritt: die Liste dahinter bleibt gemerkt.
      if (!ziel || ziel.closest('[role="dialog"], .spr-drawer')) return;
      reihe = reiheUm(ziel);
    };
    window.addEventListener("click", merke, true);
    window.addEventListener("keydown", merke, true);
    return () => {
      window.removeEventListener("click", merke, true);
      window.removeEventListener("keydown", merke, true);
    };
  }, [imProfil]);
}
