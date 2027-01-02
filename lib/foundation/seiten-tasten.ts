"use client";

/**
 * SEITEN-TASTEN (Chris, 02.01.: „rauf und runter, links, rechts mit Pfeiltasten, oder von mir aus auch mit WASD“).
 * Ergänzt `use-tastatur-steuerung.ts` um zwei Dinge, die auf JEDER Seite gleich sind:
 *   1. W A S D sind überall die Pfeiltasten (als neu ausgelöstes Pfeil-Ereignis, so versteht sie jeder vorhandene Handler).
 *   2. ←/→, das niemand sonst braucht, wechselt den Reiter der Seite.
 * ↑/↓ bleibt bei den Listen bzw. im Spielerprofil beim vorigen/nächsten Spieler. Arena und Einsatzliste behalten ihre eigenen Tasten,
 * offene Dialoge und Eingabefelder bekommen nichts. Reine Bedienung, keine Wertung.
 */
import { useEffect } from "react";

import { istEingabeZiel, istSichtbar } from "@/lib/foundation/tastatur-fenster";

const PFEIL_FUER: Record<string, string> = { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" };

export function pfeilFuerBuchstabe(e: { key: string; ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean; shiftKey?: boolean }): string | null {
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return null;
  return PFEIL_FUER[e.key.toLowerCase()] ?? null;
}

/** Nachbar-Reiter im Kreis; ohne erkennbar aktiven Reiter tut die Taste nichts. */
export function nachbarReiter(anzahl: number, aktiv: number, vor: boolean): number | null {
  if (anzahl < 2 || aktiv < 0) return null;
  return (aktiv + (vor ? 1 : -1) + anzahl) % anzahl;
}

/** Reiter-Zeilen der Seiten, in der Reihenfolge der Bevorzugung. */
/** Profil-Blatt (Markt, Draft): liegt es offen, gehören ←/→ seinen eigenen Reitern. */
const BLATT_REITER = ".drf-profil-reiter";
export const REITER_ZEILEN = '[data-testid="foundation-subnav"], [role="tablist"], [data-tasten-fenster="reiter"]';
export const REITER_AKTIV = '[aria-selected="true"], [aria-current="page"], [aria-current="true"], [aria-pressed="true"], .an, .is-an, .is-active, .active, .on, .is-on';
const DIALOG = '[role="dialog"], [aria-modal="true"], [role="menu"], [role="listbox"], dialog[open], [data-nl-overlay-open], .nl-rankdrawer, .nl-rankdrawer-backdrop, .player-drawer-backdrop';

function sichtbar(element: Element): boolean {
  return istSichtbar(element, window.getComputedStyle(element).visibility);
}

/** Liegt etwas über der Seite? Nur SICHTBARES zählt (manche Dialoge stehen dauerhaft unsichtbar im Dokument). */
export function dialogSichtbarOffen(fuer?: Element | null): boolean {
  // Ein Dialog, in dem `fuer` selbst steht (Profil-Blatt in Markt und Draft), sperrt `fuer` nicht.
  return Array.from(document.querySelectorAll(DIALOG)).some((e) => !e.matches(".tut-blase") && !(fuer && e.contains(fuer)) && sichtbar(e));
}

function reiterWechseln(vor: boolean, selektor: string): boolean {
  for (const zeile of Array.from(document.querySelectorAll<HTMLElement>(selektor))) {
    if (!sichtbar(zeile)) continue;
    const tabs = Array.from(zeile.querySelectorAll<HTMLElement>('[role="tab"]'));
    const knoepfe = (tabs.length ? tabs : Array.from(zeile.querySelectorAll<HTMLElement>("button"))).filter((k) => !k.matches(":disabled") && sichtbar(k));
    const neu = nachbarReiter(knoepfe.length, knoepfe.findIndex((k) => k.matches(REITER_AKTIV)), vor);
    if (neu == null) continue;
    knoepfe[neu]!.click();
    return true;
  }
  return false;
}

/** `aus` = Ansichten mit eigenen Tasten (Arena, Einsatzliste). */
export function useSeitenTasten(aus: boolean): void {
  useEffect(() => {
    if (aus) return undefined;
    const imFeld = (ziel: EventTarget | null) => {
      const el = ziel instanceof HTMLElement ? ziel : null;
      return istEingabeZiel({ tag: el?.tagName, editierbar: el?.isContentEditable, rolle: el?.getAttribute("role") });
    };
    const buchstabe = (event: KeyboardEvent) => {
      const pfeil = pfeilFuerBuchstabe(event);
      if (!pfeil || event.defaultPrevented || imFeld(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      (event.target ?? window).dispatchEvent(new KeyboardEvent("keydown", { key: pfeil, code: pfeil, bubbles: true, cancelable: true, repeat: event.repeat }));
    };
    const quer = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || imFeld(event.target)) return;
      // Erst NACH allen anderen Handlern: wer die Taste braucht (Raster, Draft, Menü), setzt `defaultPrevented`.
      window.setTimeout(() => {
        if (event.defaultPrevented) return;
        const blatt = Array.from(document.querySelectorAll(BLATT_REITER)).find(sichtbar);
        if (dialogSichtbarOffen(blatt)) return;
        reiterWechseln(event.key === "ArrowRight", blatt ? BLATT_REITER : REITER_ZEILEN);
      }, 0);
    };
    window.addEventListener("keydown", buchstabe, true);
    window.addEventListener("keydown", quer);
    return () => {
      window.removeEventListener("keydown", buchstabe, true);
      window.removeEventListener("keydown", quer);
    };
  }, [aus]);
}
