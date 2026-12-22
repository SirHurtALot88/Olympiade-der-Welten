/**
 * TASTATURSTEUERUNG ÜBERALL (Chris, 21.12.): die reinen Regeln und die Markierung der „Fenster" einer Seite.
 * Die Verdrahtung am Browser steckt in `use-tastatur-steuerung.ts` (EIN Mal in der Foundation-Schale eingehängt).
 *
 * Eine Seite macht nichts weiter, als ihre Fenster zu markieren:
 *
 *   <section {...tastenListe('[data-testid="zeile"]', { haupt: true })}>   Liste: ↑/↓ wählt (wie ein Klick), Enter öffnet (wie ein Klick auf den Namen)
 *   <aside {...tastenBereich()}>                                           Seitenspalte: Tab kommt hin, ↑/↓ scrollt wie gewohnt
 *   <nav {...tastenReiter()}>                                              Reiter: ←/→ wechselt
 *
 * Tab/Umschalt+Tab springt durch die sichtbaren Fenster. Leertaste („Weiter"), Esc und Strg/Alt-Kürzel werden hier nie belegt.
 * Nur Anzeige und Bedienung, keine Wertung.
 */

export type TastenFensterArt = "liste" | "bereich" | "reiter";

export const TASTEN_FENSTER_SELEKTOR = "[data-tasten-fenster]";
/** Der Name in einer Zeile: Enter klickt ihn (= Profil öffnen). */
export const TASTEN_NAME_SELEKTOR = "[data-tasten-name], .bc-name";
/** Woran eine gewählte Zeile zu erkennen ist (die Seiten setzen das schon beim Klick). */
export const TASTEN_GEWAEHLT_SELEKTOR = '[aria-selected="true"], [aria-current="true"], .is-gewaehlt';

export type TastenListeOptionen = {
  /** Hauptliste der Seite: hier landen ↑/↓, solange kein Fenster aktiv und nichts gewählt ist. */
  haupt?: boolean;
  /** Der Klick auf die Zeile öffnet schon etwas: ↑/↓ markiert dann nur, Enter klickt. */
  klickOeffnet?: boolean;
  /** Die Seite hat ein eigenes Enter (Postfach: Ziel der Meldung). */
  eigenesEnter?: boolean;
};

export function tastenListe(zeilenSelektor: string, optionen: TastenListeOptionen = {}) {
  return {
    "data-tasten-fenster": "liste" as TastenFensterArt,
    "data-tasten-zeilen": zeilenSelektor,
    "data-tasten-haupt": optionen.haupt ? "1" : undefined,
    "data-tasten-klick": optionen.klickOeffnet ? "oeffnet" : undefined,
    "data-tasten-enter": optionen.eigenesEnter ? "eigen" : undefined,
    tabIndex: -1,
  };
}

export function tastenBereich() {
  return { "data-tasten-fenster": "bereich" as TastenFensterArt, tabIndex: -1 };
}

export function tastenReiter() {
  return { "data-tasten-fenster": "reiter" as TastenFensterArt, tabIndex: -1 };
}

/* ------------------------------------------------------------------ Reine Regeln ------------------------------------------------------------------ */

/** Eigene Bedien-Elemente, in denen Tab und Pfeile ihre normale Bedeutung behalten. */
const EINGABE_ROLLEN = new Set(["textbox", "searchbox", "combobox", "listbox", "option", "menu", "menuitem", "slider", "spinbutton", "radio", "radiogroup"]);

export function istEingabeZiel(ziel: { tag?: string | null; editierbar?: boolean; rolle?: string | null }): boolean {
  const tag = (ziel.tag ?? "").toLowerCase();
  if (ziel.editierbar || tag === "input" || tag === "textarea" || tag === "select") return true;
  return EINGABE_ROLLEN.has(ziel.rolle ?? "");
}

export type SichtbarkeitsElement = {
  isConnected: boolean;
  getClientRects(): ArrayLike<unknown>;
  closest(selektor: string): unknown;
};

/** Steht das Element wirklich auf dem Schirm? `display:none`, `hidden` und `inert` zählen nicht. */
export function istSichtbar(element: SichtbarkeitsElement, sichtbarkeit?: string | null): boolean {
  if (!element.isConnected || element.getClientRects().length === 0) return false;
  if (element.closest("[hidden], [inert]")) return false;
  return sichtbarkeit !== "hidden";
}

/** Tab/Umschalt+Tab: nächstes Fenster, im Kreis. Ohne aktives Fenster: Tab = erstes, Umschalt+Tab = letztes. */
export function naechstesFenster(anzahl: number, aktiv: number, rueckwaerts: boolean): number {
  if (anzahl <= 0) return -1;
  if (aktiv < 0) return rueckwaerts ? anzahl - 1 : 0;
  return (aktiv + (rueckwaerts ? -1 : 1) + anzahl) % anzahl;
}

export type PfeilTaste = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

/**
 * Nächste Zeile. `spalten` = Zeilen nebeneinander (1 = Liste, >1 = Kartenraster): ↑/↓ springt dann eine Rasterzeile, ←/→ eine Karte.
 * Am Rand bleibt die Wahl stehen. Ohne Wahl: ↓/→ = erste, ↑/← = letzte. `null` = diese Taste gehört nicht der Liste.
 */
export function naechsteZeile(anzahl: number, index: number, taste: PfeilTaste, spalten = 1): number | null {
  if (anzahl <= 0) return null;
  const quer = taste === "ArrowLeft" || taste === "ArrowRight";
  if (quer && spalten <= 1) return null;
  const vor = taste === "ArrowDown" || taste === "ArrowRight";
  if (index < 0) return vor ? 0 : anzahl - 1;
  const schritt = quer ? 1 : Math.max(1, spalten);
  const ziel = index + (vor ? schritt : -schritt);
  if (ziel < 0) return index;
  if (ziel > anzahl - 1) {
    // Unter einer Karte in der vorletzten Reihe fehlt eine: dann die letzte nehmen.
    const reihe = Math.max(1, spalten);
    return !quer && Math.floor(index / reihe) < Math.floor((anzahl - 1) / reihe) ? anzahl - 1 : index;
  }
  return ziel;
}

/** Welche Liste gehört zu ↑/↓, wenn kein Fenster aktiv ist: die mit Wahl, sonst die Hauptliste, sonst die erste. */
export function hauptListe(listen: ReadonlyArray<{ mitWahl: boolean; haupt: boolean }>): number {
  if (listen.length === 0) return -1;
  const mitWahl = listen.findIndex((l) => l.mitWahl);
  if (mitWahl >= 0) return mitWahl;
  const haupt = listen.findIndex((l) => l.haupt);
  return haupt >= 0 ? haupt : 0;
}
