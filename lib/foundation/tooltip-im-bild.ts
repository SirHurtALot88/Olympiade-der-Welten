"use client";

import { useEffect } from "react";

/**
 * TOOLTIP IM BILD (Chris, 21.12.): Der Text-Tooltip (`data-bc-tip`, reines CSS) darf nie aus dem Bildschirm ragen. Unten am Rand klappt er
 * nach oben, am rechten Rand rechtsbündig zum Auslöser, am linken linksbündig. Das CSS kann seine eigene Größe nicht messen; darum
 * schätzt diese Funktion Breite und Höhe aus der Textlänge (Schrift 13,5 px, höchstens 260 px breit) und setzt beim Überfahren
 * `data-tip-v` und `data-tip-h` am Auslöser. Die Regeln dazu stehen in `broadcast.css`. REINE ANZEIGE.
 */
export type TooltipRahmen = { left: number; right: number; top: number; bottom: number };
export type TooltipLage = { vertikal: "unten" | "oben"; horizontal: "mitte" | "start" | "ende" };

const RAND = 8;
const MAX_BREITE = 260;
const ZEICHEN_BREITE = 7.4;
const ZEILE = 18;
const ABSTAND = 7;

/** Geschätzte Größe des Tooltips für einen Text (px). */
export function tooltipGroesse(text: string): { breite: number; hoehe: number } {
  const zeilen = text.split("\n");
  const breite = Math.min(MAX_BREITE, Math.max(...zeilen.map((z) => z.length)) * ZEICHEN_BREITE + 20);
  const nutz = Math.max(40, breite - 20);
  const umbrueche = zeilen.reduce((summe, z) => summe + Math.max(1, Math.ceil((z.length * ZEICHEN_BREITE) / nutz)), 0);
  return { breite, hoehe: umbrueche * ZEILE + 14 };
}

export function tooltipLage(auslöser: TooltipRahmen, text: string, fenster: { breite: number; hoehe: number }): TooltipLage {
  const { breite, hoehe } = tooltipGroesse(text);
  const mitteX = (auslöser.left + auslöser.right) / 2;
  const untenPlatz = fenster.hoehe - RAND - (auslöser.bottom + ABSTAND);
  const obenPlatz = auslöser.top - ABSTAND - RAND;
  // Nach oben nur, wenn unten nicht reicht und oben mehr Platz ist (sonst bleibt es unten).
  const vertikal = hoehe > untenPlatz && obenPlatz > untenPlatz ? "oben" : "unten";
  let horizontal: TooltipLage["horizontal"] = "mitte";
  if (mitteX - breite / 2 < RAND) horizontal = "start";
  else if (mitteX + breite / 2 > fenster.breite - RAND) horizontal = "ende";
  return { vertikal, horizontal };
}

/** Einmal in der Shell einhängen: beim Überfahren (und Fokus) jedes `[data-bc-tip]` Lage setzen. */
export function useTooltipImBild(): void {
  useEffect(() => {
    const setze = (ereignis: Event) => {
      const ziel = ereignis.target;
      if (!(ziel instanceof Element)) return;
      const auslöser = ziel.closest<HTMLElement>("[data-bc-tip]");
      if (!auslöser) return;
      const text = auslöser.getAttribute("data-bc-tip") ?? "";
      if (!text) return;
      const lage = tooltipLage(auslöser.getBoundingClientRect(), text, { breite: window.innerWidth, hoehe: window.innerHeight });
      auslöser.dataset.tipV = lage.vertikal;
      auslöser.dataset.tipH = lage.horizontal;
    };
    document.addEventListener("mouseover", setze, true);
    document.addEventListener("focusin", setze, true);
    return () => {
      document.removeEventListener("mouseover", setze, true);
      document.removeEventListener("focusin", setze, true);
    };
  }, []);
}
