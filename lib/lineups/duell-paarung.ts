/**
 * DUELL-PAARUNG: BESTER GEGEN BESTEN (Chris 29.12.). In den Disziplinen, in denen Einzelne gegeneinander antreten, trifft
 * der Staerkste des einen Teams auf den Staerksten des anderen, der Zweite auf den Zweiten und so weiter. Vorher paarte
 * der Aufstellungsplatz (Slot i gegen Slot i). EINE Funktion fuer Vorschau (Vorstellungs-Tafel, Einsatzliste), Feld und
 * Wertung: der Arena-Adapter schreibt den Paar-Rang in die Aufstellung (`paar`), der Motor paart danach.
 * Regel und Rueckweg: `lib/resolve/duell-paarung.ts` (`seasonState.duellPaarung`, `OLY_DUELL_PAARUNG=alt`).
 *
 * "Staerke" ist die Eignung im Slot (roh + Slot-Bonus, gerundet wie angezeigt), ohne Form, Moral und Karten: fuer beide
 * Seiten sichtbar und auf Server und Browser gleich. Gleichstand: kleinerer Slot zuerst, dann Spieler-Id.
 * Ungleiche Starterzahl: gepaart wird von oben, die Schwaechsten der groesseren Seite bleiben ohne Gegner.
 */
import { duellPaarungFuer } from "@/lib/resolve/duell-paarung";
import { basketballFormatVarianteFuer } from "@/lib/resolve/format-varianten";
import { hockeyModusFuer } from "@/lib/resolve/hockey-modus";
import { showcaseRegelFuer } from "@/lib/resolve/showcase-regel";
import { WERTUNGS_MODUS_TABELLE, wertungsModusFuer } from "@/lib/resolve/wertungs-modus";

export type DuellKandidat = { id: string; staerke: number | null; slotIndex: number };

/** Die Ids in Paarungs-Reihenfolge: Rang i der einen Seite trifft Rang i der anderen. */
export function duellReihenfolge(kandidaten: readonly DuellKandidat[]): string[] {
  return [...kandidaten]
    .sort((a, b) => (b.staerke ?? -Infinity) - (a.staerke ?? -Infinity) || a.slotIndex - b.slotIndex || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((k) => k.id);
}

/**
 * Gilt "Bester gegen Besten" fuer diese Disziplin an diesem Spieltag? Basketball nur im Dreier-Shootout, Hockey nur im
 * Shootout (sonst Mannschaftsspiel). Gewichtheben, Football und Breaking bleiben beim Slot: dort traegt der Platz eine
 * eigene Rolle (Hebeplan, Position, Reihenfolge der Kette).
 */
export function duellPaarungGilt(
  gameState: Parameters<typeof duellPaarungFuer>[0] & Parameters<typeof basketballFormatVarianteFuer>[0] & Parameters<typeof hockeyModusFuer>[0],
  disciplineId: string | null | undefined,
  matchdayId: string | null | undefined,
): boolean {
  if (duellPaarungFuer(gameState, matchdayId) !== "neu") return false;
  if (disciplineId === "fechten" || disciplineId === "tennis" || disciplineId === "speed-schach") return true;
  if (disciplineId === "basketball") return basketballFormatVarianteFuer(gameState, matchdayId) === "dreier";
  if (disciplineId === "hockey") return hockeyModusFuer(gameState, matchdayId) === "shootout";
  return false;
}

/**
 * Bildet erst die Leistung im Spiel die Paare (Motor `wmSoloPaarung`: Bester gegen Besten)? Solo-Duelle der Disziplinen mit
 * Platz-Paarung. Showcase nur in der alten Talentshow; die Doppelbühne paart rundenweise. Reine Anzeige.
 */
export function duelleNachLeistung(
  gameState: Parameters<typeof wertungsModusFuer>[0] & Parameters<typeof showcaseRegelFuer>[0],
  disciplineId: string | null | undefined,
  matchdayId: string | null | undefined,
): boolean {
  if (!disciplineId || WERTUNGS_MODUS_TABELLE[disciplineId]?.soloPaarung !== "platz") return false;
  if (wertungsModusFuer(gameState, disciplineId, matchdayId) !== "solo") return false;
  return disciplineId !== "showcase" || showcaseRegelFuer(gameState, matchdayId) === "alt";
}

/**
 * VORSCHAU DER EINSATZLISTE: ordnet die geschaetzten Gegner den eigenen Plaetzen so zu, wie das Feld paart. Eigene Plaetze
 * nach Staerke (leere zuletzt), Gegner nach der Mitte ihrer Scouting-Spanne; Rang trifft Rang. Zurueck kommen dieselben
 * Gegner-Eintraege mit dem `slotIndex` des eigenen Platzes, dem sie gegenueberstehen. `festerPlatz` (Torwart) bleibt stehen.
 */
export function gegnerAufPaarPlaetze<T extends { slotIndex: number; spanne: { min: number; max: number } | null }>(
  eigene: ReadonlyArray<{ slotIndex: number; staerke: number | null }>,
  gegner: readonly T[],
  festerPlatz?: number,
): T[] {
  const id = (slotIndex: number) => String(slotIndex).padStart(3, "0");
  const reihe = (liste: ReadonlyArray<{ slotIndex: number; staerke: number | null }>) =>
    duellReihenfolge(liste.filter((e) => e.slotIndex !== festerPlatz).map((e) => ({ id: id(e.slotIndex), slotIndex: e.slotIndex, staerke: e.staerke }))).map(Number);
  const eigenReihe = reihe(eigene);
  const gegnerReihe = reihe(gegner.map((g) => ({ slotIndex: g.slotIndex, staerke: g.spanne ? (g.spanne.min + g.spanne.max) / 2 : null })));
  const platzVon = new Map(gegnerReihe.map((slotIndex, rang) => [slotIndex, eigenReihe[rang] ?? slotIndex] as const));
  return gegner.map((g) => (g.slotIndex === festerPlatz ? g : { ...g, slotIndex: platzVon.get(g.slotIndex) ?? g.slotIndex }));
}
