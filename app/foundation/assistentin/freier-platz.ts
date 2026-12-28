/**
 * Wo die Assistentin sitzen darf (28.12.): sie verdeckt nichts, worüber man entscheidet. Gesucht wird unten rechts, bei Bedarf ein
 * Stück höher; ist dort nirgends Platz, meldet sie `null` und bleibt beim Symbol.
 */

const BEDIENBAR = "button, a[href], input, select, textarea, summary, label, [role=button], [role=radio], [role=tab], [role=switch]";
/** Höhere Flächen sind Kacheln zum Stöbern (Spielerkarten), keine Entscheidung. */
const KACHEL_AB = 220;
const SCHRITT = 12;

export type Rechteck = { left: number; right: number; top: number; bottom: number };

export const ueberschneidet = (a: Rechteck, b: Rechteck) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** Der erste Abstand vom unteren Rand, an dem eine Fläche `breite` × `hoehe` am rechten Rand nichts davon trifft. */
export function freierAbstand(input: {
  breite: number;
  hoehe: number;
  rechts: number;
  ab: number;
  bis: number;
  fenster: { breite: number; hoehe: number };
  belegt: readonly Rechteck[];
}): number | null {
  const { breite, hoehe, rechts, fenster, belegt } = input;
  const right = fenster.breite - rechts;
  for (let abstand = input.ab; abstand <= input.bis; abstand += SCHRITT) {
    const bottom = fenster.hoehe - abstand;
    const flaeche = { left: right - breite, right, top: bottom - hoehe, bottom };
    if (flaeche.top < 0) return null;
    if (!belegt.some((r) => ueberschneidet(flaeche, r))) return abstand;
  }
  return null;
}

/** So breit ist der Streifen am rechten Rand, in dem sie überhaupt sitzen kann; links davon wird nicht gemessen. */
const RANDSTREIFEN = 560;

/** Knöpfe, Bilder und alles mit Text: auch eine Zahl, die man zum Entscheiden braucht, soll frei bleiben. */
function kandidaten(dokument: Document): Set<Element> {
  const aus = new Set<Element>(dokument.querySelectorAll(`${BEDIENBAR}, img`));
  const lauf = dokument.createTreeWalker(dokument.body, NodeFilter.SHOW_TEXT);
  for (let knoten = lauf.nextNode(); knoten; knoten = lauf.nextNode()) {
    if (knoten.parentElement && knoten.textContent?.trim()) aus.add(knoten.parentElement);
  }
  return aus;
}

/** Alles davon, was gerade sichtbar ist (ohne sie selbst; abgeschnittene Zeilen in Rollbereichen zählen nicht). */
export function bedienbares(dokument: Document): Rechteck[] {
  const eigen = (el: Element) => el.closest(".asse, .asse-symbol") != null;
  const aus: Rechteck[] = [];
  for (const el of kandidaten(dokument)) {
    if (eigen(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.height > KACHEL_AB || r.bottom <= 0 || r.top >= window.innerHeight || r.right <= window.innerWidth - RANDSTREIFEN) continue;
    // Nur was an seiner Stelle wirklich oben liegt.
    const x = Math.min(window.innerWidth - 1, Math.max(window.innerWidth - RANDSTREIFEN, r.left + r.width / 2));
    const sichtbar = [r.top + 3, r.top + r.height / 2, r.bottom - 3].some((y) => {
      if (y < 0 || y >= window.innerHeight) return false;
      const oben = dokument.elementsFromPoint(x, y).find((treffer) => !eigen(treffer));
      return oben != null && (el === oben || el.contains(oben));
    });
    if (sichtbar) aus.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
  }
  return aus;
}
