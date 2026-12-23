/**
 * NICHT ABGEGEBENE AUFSTELLUNG ÜBER DAS NEULADEN MERKEN (Spieltest 22.12.: nach dem Neuladen war sie ohne Warnung weg).
 *
 * Die Ablage des Browsers hält nur, was noch NICHT auf dem Server steht. Sie wird nur wiederhergestellt, solange der gespeicherte
 * Stand auf dem Server derselbe ist wie beim Merken (`basisStand`): wurde inzwischen etwas gespeichert (anderes Gerät, KI,
 * Abgabe), gewinnt der Server. Reine Oberfläche, der Spielstand wird nie verändert.
 */
import type { GemerkterEntwurf, EntwurfOrt } from "@/lib/lineups/entwurf-gedaechtnis";
import { entwurfSchluessel } from "@/lib/lineups/entwurf-gedaechtnis";

export type AblageSpeicher = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type Eintrag = { basisStand: string; entwurf: GemerkterEntwurf };

const PRAEFIX = "oly-aufstellung-entwurf:";

function speicherVomBrowser(): AblageSpeicher | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Ein Entwurf als Zeichenkette ohne leere Plätze und in fester Reihenfolge: gleich aussehende Aufstellungen sind gleich. */
export function entwurfAbdruck(entwurf: GemerkterEntwurf): string {
  const stabil = (wert: unknown): unknown => {
    if (Array.isArray(wert)) return wert.map(stabil);
    if (!wert || typeof wert !== "object") return wert;
    return Object.fromEntries(
      Object.entries(wert as Record<string, unknown>)
        .filter(([, inhalt]) => inhalt !== null && inhalt !== undefined && inhalt !== "")
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([schluessel, inhalt]) => [schluessel, stabil(inhalt)]),
    );
  };
  return JSON.stringify(stabil(entwurf));
}

export function merkeInAblage(ort: EntwurfOrt, entwurf: GemerkterEntwurf, basisStand: string, speicher = speicherVomBrowser()): void {
  try {
    speicher?.setItem(PRAEFIX + entwurfSchluessel(ort), JSON.stringify({ basisStand, entwurf } satisfies Eintrag));
  } catch {
    // Volle oder gesperrte Ablage: dann eben ohne Merken.
  }
}

export function vergissInAblage(ort: EntwurfOrt, speicher = speicherVomBrowser()): void {
  try {
    speicher?.removeItem(PRAEFIX + entwurfSchluessel(ort));
  } catch {
    // Siehe oben.
  }
}

/** Der gemerkte Entwurf, oder `null`. Spieler, die nicht mehr im Kader stehen, fallen heraus. */
export function liesAusAblage(
  ort: EntwurfOrt,
  basisStand: string,
  kaderZeilen: ReadonlySet<string>,
  speicher = speicherVomBrowser(),
): GemerkterEntwurf | null {
  try {
    const roh = speicher?.getItem(PRAEFIX + entwurfSchluessel(ort));
    if (!roh) return null;
    const eintrag = JSON.parse(roh) as Eintrag;
    const entwurf = eintrag?.entwurf;
    if (eintrag.basisStand !== basisStand || !entwurf?.selections || !entwurf.captains || !entwurf.modifiers) return null;
    const imKader = (id: string) => (id && kaderZeilen.has(id) ? id : "");
    return {
      ...entwurf,
      selections: Object.fromEntries(Object.entries(entwurf.selections).map(([platz, id]) => [platz, imKader(id)])),
      captains: { d1: imKader(entwurf.captains.d1), d2: imKader(entwurf.captains.d2) },
    };
  } catch {
    return null;
  }
}
