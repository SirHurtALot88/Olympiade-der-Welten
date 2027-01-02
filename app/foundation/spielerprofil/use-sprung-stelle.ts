"use client";

import { useEffect, type RefObject } from "react";

import { stellenSelektor } from "@/lib/foundation/sprung";

/**
 * Markiert die angesprungene Stelle im offenen Reiter und rückt sie ins Bild. Ein Ort für alle Reiter, damit keiner eigene
 * Markier-Logik braucht. Reiter laden teils nach, darum wird kurz nachgesehen, bis die Stelle da ist.
 */
export function useSprungStelle(wurzel: RefObject<HTMLElement | null>, stelle: string | null) {
  useEffect(() => {
    if (!stelle) return;
    let markiert: Element[] = [];
    let versuche = 0;
    const suche = () => {
      markiert = Array.from(wurzel.current?.querySelectorAll(stellenSelektor(stelle)) ?? []);
      if (markiert.length === 0) return ++versuche > 20 ? window.clearInterval(uhr) : undefined;
      window.clearInterval(uhr);
      for (const el of markiert) el.setAttribute("data-sprung-markiert", "");
      markiert[0]!.scrollIntoView?.({ block: "nearest" });
    };
    const uhr = window.setInterval(suche, 100);
    suche();
    return () => {
      window.clearInterval(uhr);
      for (const el of markiert) el.removeAttribute("data-sprung-markiert");
    };
  }, [wurzel, stelle]);
}
