/**
 * SEITENSTAND (Chris, 22.12.): „wenn ich in einem Spielerprofil bin, möchte ich zurück auf die Seite, woher ich komme.“
 *
 * Die Seiten werden beim Weg ins Profil abgebaut; Reiter, Blatt, Auswahl und Scrollposition lebten nur im React-State und waren nach
 * „Zurück“ weg. Hier liegt die EINE Stelle dafür: unmittelbar vor jedem neuen History-Eintrag (`pushState`) wird der Stand der offenen
 * Seite in den Eintrag geschrieben, den man gerade verlässt. Zurück (Pfeil, Browser, Maustaste, Tastatur) holt ihn wieder.
 * Ein frischer Weg über die Navigation beginnt ohne gemerkten Stand, also wie bisher.
 *
 * Seiten benutzen dafür `useSeitenStand` (use-seiten-stand.ts) statt `useState`. Die Scrollposition braucht keinen Code je Seite.
 */

/** Schlüssel unter `history.state`; das Präfix `olySub:` überlebt `writeFoundationUrlState(…, "replace")`. */
export const SEITEN_STAND_PRAEFIX = "olySub:";
const SCROLL_SCHLUESSEL = `${SEITEN_STAND_PRAEFIX}scroll`;

export type ScrollStelle = { pfad: string; oben: number; links: number };
type Leser = () => [string, unknown];

const leser = new Set<Leser>();

/** Eine offene Seite meldet einen Wert an; die Rückgabe meldet ihn wieder ab. */
export function meldeSeitenWert(lies: Leser): () => void {
  leser.add(lies);
  return () => void leser.delete(lies);
}

function historienKopf(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  const zustand = window.history.state;
  return zustand && typeof zustand === "object" ? (zustand as Record<string, unknown>) : {};
}

export function leseSeitenWert<T>(schluessel: string): T | undefined {
  return historienKopf()[SEITEN_STAND_PRAEFIX + schluessel] as T | undefined;
}

/** Eindeutiger CSS-Pfad eines Elements (bis zur nächsten id bzw. zum body). */
function cssPfad(element: Element): string | null {
  const teile: string[] = [];
  let aktuell: Element | null = element;
  while (aktuell && aktuell !== document.body && aktuell !== document.documentElement) {
    if (aktuell.id) {
      teile.unshift(`#${CSS.escape(aktuell.id)}`);
      return teile.join(" > ");
    }
    const tag: string = aktuell.tagName.toLowerCase();
    let nummer = 1;
    for (let geschwister = aktuell.previousElementSibling; geschwister; geschwister = geschwister.previousElementSibling) {
      if (geschwister.tagName === aktuell.tagName) nummer += 1;
    }
    teile.unshift(`${tag}:nth-of-type(${nummer})`);
    aktuell = aktuell.parentElement;
  }
  return aktuell === document.body ? ["body", ...teile].join(" > ") : null;
}

function sammleScroll(): ScrollStelle[] {
  if (typeof document === "undefined") return [];
  const stellen: ScrollStelle[] = [];
  if (window.scrollY || window.scrollX) stellen.push({ pfad: "", oben: window.scrollY, links: window.scrollX });
  for (const element of Array.from(document.body?.querySelectorAll("*") ?? [])) {
    if (!element.scrollTop && !element.scrollLeft) continue;
    const pfad = cssPfad(element);
    if (pfad) stellen.push({ pfad, oben: element.scrollTop, links: element.scrollLeft });
    if (stellen.length >= 40) break;
  }
  return stellen;
}

/** Vor `pushState` rufen: beschriftet den Eintrag, der gleich verlassen wird, mit dem Stand der Seite. */
export function sichereSeitenStand(): void {
  if (typeof window === "undefined") return;
  const neu: Record<string, unknown> = { ...historienKopf(), [SCROLL_SCHLUESSEL]: sammleScroll() };
  for (const lies of leser) {
    const [schluessel, wert] = lies();
    neu[SEITEN_STAND_PRAEFIX + schluessel] = wert;
  }
  try {
    window.history.replaceState(neu, "", window.location.href);
  } catch {
    /* Ein nicht klonbarer Wert darf die Navigation nie aufhalten. */
  }
}

let laufenderScroll: (() => void) | null = null;

/**
 * Nach „Zurück“ (popstate): die gemerkten Scrollstellen setzen, sobald die Seite wieder steht (Listen laden oft nach). Bricht ab,
 * sobald der Spieler selbst scrollt, klickt oder tippt, spätestens nach `dauerMs`.
 */
export function stelleSeitenScrollWiederHer(dauerMs = 4000): void {
  laufenderScroll?.();
  const gemerkt = historienKopf()[SCROLL_SCHLUESSEL] as ScrollStelle[] | undefined;
  if (!gemerkt?.length) return;

  let offen = [...gemerkt];
  let uhr: number | undefined;
  const ende = Date.now() + dauerMs;
  const eingaben = ["wheel", "pointerdown", "touchstart", "keydown"] as const;
  const abbrechen = () => {
    if (uhr !== undefined) window.clearTimeout(uhr);
    for (const name of eingaben) window.removeEventListener(name, abbrechen, true);
    laufenderScroll = null;
  };
  const versuche = () => {
    const letzter = Date.now() >= ende;
    offen = offen.filter(({ pfad, oben, links }) => {
      if (!pfad) {
        const reicht = document.documentElement.scrollHeight - window.innerHeight >= oben - 1;
        if (reicht || letzter) window.scrollTo(links, oben);
        return !reicht;
      }
      const element = document.querySelector(pfad);
      if (!element) return true;
      const reicht = element.scrollHeight - element.clientHeight >= oben - 1 && element.scrollWidth - element.clientWidth >= links - 1;
      if (reicht || letzter) {
        element.scrollTop = oben;
        element.scrollLeft = links;
      }
      return !reicht;
    });
    if (offen.length === 0 || letzter) abbrechen();
    else uhr = window.setTimeout(versuche, 100);
  };
  for (const name of eingaben) window.addEventListener(name, abbrechen, true);
  laufenderScroll = abbrechen;
  // Erst nach dem Neuzeichnen: beim popstate steht noch die verlassene Seite im Dokument.
  uhr = window.setTimeout(versuche, 100);
}
