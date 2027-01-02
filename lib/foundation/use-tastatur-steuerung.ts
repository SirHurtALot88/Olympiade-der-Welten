"use client";

/**
 * TASTATURSTEUERUNG ÜBERALL (Chris, 21.12.): der EINE Baustein am Browser. Einmal in der Foundation-Schale eingehängt; Seiten markieren
 * nur ihre Fenster (`tastatur-fenster.ts`). Ohne sichtbares Fenster (Arena, Einsatzliste, Spielerprofil) rührt er keine Taste an.
 *
 * Er hört in der Aufnahme-Phase am `window`: was er belegt, kommt bei Zeilen- und Seiten-Handlern nicht mehr an.
 */
import { useEffect } from "react";

import {
  hauptListe,
  istEingabeZiel,
  istSichtbar,
  naechsteZeile,
  naechstesFenster,
  TASTEN_FENSTER_SELEKTOR,
  TASTEN_GEWAEHLT_SELEKTOR,
  TASTEN_NAME_SELEKTOR,
  type PfeilTaste,
} from "@/lib/foundation/tastatur-fenster";

const AKTIV = "data-tasten-aktiv";
const MARKE = "data-tasten-wahl";
const UEBERLAGERUNG = [
  '[role="dialog"]',
  '[aria-modal="true"]',
  '[role="menu"]',
  '[role="listbox"]',
  "dialog[open]",
  "[data-nl-overlay-open]",
  ".nl-rankdrawer",
  ".nl-rankdrawer-backdrop",
  ".foundation-drilldown-page",
  ".player-drawer-backdrop",
  '[data-testid="spielerprofil-seite"]',
].join(",");
const KNOPF = 'button, a, summary, [role="button"], [role="tab"], [role="link"]';
const FOKUSIERBAR = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

function sichtbar(element: Element): boolean {
  return istSichtbar(element, window.getComputedStyle(element).visibility);
}

function fensterListe(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(TASTEN_FENSTER_SELEKTOR)).filter(sichtbar);
}

function ueberlagerungOffen(): boolean {
  // Die Tutorial-Blase ist zwar ein `dialog`, sperrt aber nichts (keine Klicksperre): die Tasten gehen an ihr vorbei.
  return Array.from(document.querySelectorAll(UEBERLAGERUNG)).some((e) => !e.matches(".tut-blase") && sichtbar(e));
}

function zeilenVon(fenster: HTMLElement): HTMLElement[] {
  const selektor = fenster.getAttribute("data-tasten-zeilen");
  return selektor ? Array.from(fenster.querySelectorAll<HTMLElement>(selektor)).filter(sichtbar) : [];
}

function gewaehlteZeile(zeilen: readonly HTMLElement[]): number {
  // Die Marke (nur bei Listen, deren Klick schon öffnet) geht vor.
  const marke = zeilen.findIndex((z) => z.hasAttribute(MARKE));
  return marke >= 0 ? marke : zeilen.findIndex((z) => z.matches(TASTEN_GEWAEHLT_SELEKTOR));
}

/** Karten im Raster: wie viele stehen in der ersten Reihe nebeneinander. */
function spaltenVon(zeilen: readonly HTMLElement[]): number {
  if (zeilen.length < 2) return 1;
  const oben = zeilen[0]!.getBoundingClientRect().top;
  return Math.max(1, zeilen.filter((z) => Math.abs(z.getBoundingClientRect().top - oben) < 4).length);
}

/** Ein Knopf oder Link, der weder Fenster noch Listenzeile ist. */
function istEinzelKnopf(ziel: HTMLElement | null): boolean {
  if (!ziel || !ziel.matches(FOKUSIERBAR + "," + KNOPF)) return false;
  if (ziel.matches(TASTEN_FENSTER_SELEKTOR)) return false;
  const selektor = ziel.closest(TASTEN_FENSTER_SELEKTOR)?.getAttribute("data-tasten-zeilen");
  return !(selektor && ziel.matches(selektor));
}

export function useTastaturSteuerung(): void {
  useEffect(() => {
    let aktiv: HTMLElement | null = null;
    // Wandert der Nutzer gerade mit dem normalen Tab durch Felder und Knöpfe? Dann bleibt Tab normal, bis er klickt oder ein Fenster nimmt.
    // (`:focus-visible` taugt dafür nicht: der Browser setzt es schon beim nächsten Tastendruck auch nach einem Mausklick.)
    let imFormular = false;

    // Der Rahmen ist ein eigenes Element ÜBER der Seite: so wird er nie von Zeilen, Köpfen oder Rändern verdeckt und ändert kein Layout.
    const linie = document.createElement("div");
    linie.className = "tasten-rahmen";
    linie.setAttribute("aria-hidden", "true");
    let takt = 0;
    let runde = 0;
    const nachfuehren = () => {
      takt = 0;
      if (!aktiv?.isConnected || !aktiv.hasAttribute(AKTIV)) {
        linie.remove();
        return;
      }
      const r = aktiv.getBoundingClientRect();
      // Die Überlagerungen (Profil, Dialog) nur gelegentlich prüfen: die Suche läuft über die ganze Seite.
      if (runde++ % 10 === 0) linie.style.visibility = ueberlagerungOffen() ? "hidden" : "";
      linie.style.display = r.width && r.height ? "" : "none";
      linie.style.transform = `translate(${r.left}px, ${r.top}px)`;
      linie.style.width = `${r.width}px`;
      linie.style.height = `${r.height}px`;
      takt = window.requestAnimationFrame(nachfuehren);
    };
    const rahmen = (an: boolean) => {
      document.querySelectorAll(`[${AKTIV}]`).forEach((e) => e.removeAttribute(AKTIV));
      window.cancelAnimationFrame(takt);
      takt = 0;
      if (an && aktiv) {
        aktiv.setAttribute(AKTIV, "1");
        document.body.appendChild(linie);
        runde = 0;
        nachfuehren();
      } else linie.remove();
    };
    const zeige = (fenster: HTMLElement) => {
      aktiv = fenster;
      imFormular = false;
      rahmen(true);
      // Der Fokus zieht mit: ein späteres Enter trifft nie einen alten Knopf, Pfeile scrollen die Seitenspalte.
      fenster.focus({ preventScroll: true });
    };
    const verbrauche = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };

    const beiTaste = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
      const taste = event.key;
      const pfeil = taste === "ArrowUp" || taste === "ArrowDown" || taste === "ArrowLeft" || taste === "ArrowRight";
      if (!pfeil && taste !== "Tab" && taste !== "Enter") return;
      if (event.shiftKey && taste !== "Tab") return;
      const fenster = fensterListe();
      if (fenster.length === 0 || ueberlagerungOffen()) return;
      const ziel = event.target instanceof HTMLElement ? event.target : null;
      if (istEingabeZiel({ tag: ziel?.tagName, editierbar: ziel?.isContentEditable, rolle: ziel?.getAttribute("role") })) {
        if (taste === "Tab") imFormular = true;
        return;
      }
      if (aktiv && !fenster.includes(aktiv)) aktiv = null;

      if (taste === "Tab") {
        if (imFormular && istEinzelKnopf(ziel)) return;
        const index = aktiv ? fenster.indexOf(aktiv) : -1;
        // Nur ein Fenster und das ist schon aktiv: Tab läuft normal weiter.
        if (fenster.length === 1 && index === 0 && aktiv?.hasAttribute(AKTIV)) return;
        verbrauche(event);
        zeige(fenster[naechstesFenster(fenster.length, index, event.shiftKey)]!);
        return;
      }

      const listen = fenster.filter((f) => f.getAttribute("data-tasten-fenster") === "liste");
      const haupt = listen[hauptListe(listen.map((l) => ({ mitWahl: gewaehlteZeile(zeilenVon(l)) >= 0, haupt: l.hasAttribute("data-tasten-haupt") })))] ?? null;
      const da = aktiv ?? haupt;

      if (taste === "Enter") {
        if (event.repeat || !da) return;
        const zeilenSelektor = da.getAttribute("data-tasten-zeilen");
        const zeilen = zeilenVon(da);
        const index = gewaehlteZeile(zeilen);
        // Enter auf einem Knopf oder Link tut dessen eigene Sache; nur die gewählte Zeile selbst gehört der Liste.
        const knopf = ziel?.closest<HTMLElement>(KNOPF) ?? null;
        if (knopf && !knopf.matches(TASTEN_FENSTER_SELEKTOR) && !(zeilenSelektor && ziel === zeilen[index])) return;
        if (da.getAttribute("data-tasten-fenster") !== "liste") {
          // Seitenspalte oder Reiter: Enter geht hinein, ab da ist Tab wieder das normale Tab.
          const erstes = Array.from(da.querySelectorAll<HTMLElement>(FOKUSIERBAR)).find(sichtbar);
          if (!erstes) return;
          verbrauche(event);
          rahmen(false);
          imFormular = true;
          erstes.focus();
          return;
        }
        if (da.getAttribute("data-tasten-enter") === "eigen" || index < 0) return;
        const zeile = zeilen[index]!;
        const name = zeile.querySelector<HTMLElement>(TASTEN_NAME_SELEKTOR);
        const oeffnen = name ?? (da.getAttribute("data-tasten-klick") === "oeffnet" ? zeile : null);
        if (!oeffnen) return;
        verbrauche(event);
        oeffnen.click();
        return;
      }

      // Pfeile
      const richtung = taste as PfeilTaste;
      const art = aktiv?.getAttribute("data-tasten-fenster");
      const quer = richtung === "ArrowLeft" || richtung === "ArrowRight";
      if (art === "reiter" && quer) {
        const reiter = Array.from(aktiv!.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled])'));
        const knoepfe = (reiter.length ? reiter : Array.from(aktiv!.querySelectorAll<HTMLElement>("button:not([disabled])"))).filter(sichtbar);
        const jetzt = knoepfe.findIndex((k) => k.matches('[aria-selected="true"], [aria-current="page"], [aria-current="true"], [aria-pressed="true"], .an, .is-an, .is-active, .active'));
        const neu = knoepfe[naechstesFenster(knoepfe.length, jetzt, richtung === "ArrowLeft")];
        verbrauche(event);
        zeige(aktiv!);
        neu?.click();
        return;
      }
      // Seitenspalte: die Pfeile scrollen sie wie gewohnt und wählen nirgends etwas.
      if (art === "bereich") {
        event.stopPropagation();
        return;
      }
      // Aus der Reiter-Leiste führen hoch/runter wieder in die Liste.
      const liste = art === "liste" ? aktiv : haupt;
      if (!liste) return;
      // ←/→ gehört dem Kartenraster erst, wenn man per Tastatur darin ist (↑/↓ oder Tab); sonst wechselt es den Reiter (02.01.).
      if (quer && !(aktiv === liste && liste.hasAttribute(AKTIV))) return;
      const zeilen = zeilenVon(liste);
      const index = gewaehlteZeile(zeilen);
      const neu = naechsteZeile(zeilen.length, index, richtung, spaltenVon(zeilen));
      if (neu == null) return;
      verbrauche(event);
      zeige(liste);
      const zeile = zeilen[neu]!;
      if (neu !== index) {
        if (liste.getAttribute("data-tasten-klick") === "oeffnet") {
          zeilen.forEach((z) => z.removeAttribute(MARKE));
          zeile.setAttribute(MARKE, "1");
        } else zeile.click();
      }
      zeile.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    };

    // Maus: das angeklickte Fenster wird aktiv (für die Pfeile), aber ohne Rahmen.
    const beiMaus = (event: MouseEvent) => {
      // Synthetische Klicks aus den Pfeiltasten lösen kein `mousedown` aus.
      const ziel = event.target instanceof Element ? event.target.closest<HTMLElement>(TASTEN_FENSTER_SELEKTOR) : null;
      aktiv = ziel;
      imFormular = false;
      rahmen(false);
      document.querySelectorAll(`[${MARKE}]`).forEach((e) => e.removeAttribute(MARKE));
    };

    window.addEventListener("keydown", beiTaste, true);
    window.addEventListener("mousedown", beiMaus, true);
    return () => {
      window.removeEventListener("keydown", beiTaste, true);
      window.removeEventListener("mousedown", beiMaus, true);
      rahmen(false);
    };
  }, []);
}
