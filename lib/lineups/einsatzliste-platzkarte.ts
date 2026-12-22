/**
 * PLATZKARTE und FORMKARTEN-REIHEN der Einsatzliste (Umbau 22.12., Mockup `public/mockups/einsatzliste-neu-21-12.html`).
 * Reine Anzeige: hier wird nichts gerechnet, was nicht schon gerechnet ist. Die Bausteine einer Platzkarte sind die Schritte
 * aus `rechneArenaWert` (derselbe Wert, den die Karte vorher als „A …“ zeigte).
 */
import type { ArenaWertAufschluesselung, ArenaWertSchrittArt } from "@/lib/foundation/battle-arena/arena-wert-rechnung";

export type BausteinId = "staerke" | "rolle" | ArenaWertSchrittArt;

export type PlatzBaustein = {
  id: BausteinId;
  /** Kurzes Wort auf der Kachel. */
  wort: string;
  /** Beitrag in Stärke-Punkten; bei „staerke“ der Ausgangswert selbst. */
  wert: number;
  /** Ein Satz für den Hover. */
  satz: string;
};

/** Diese fünf stehen immer auf der Karte (auch mit 0); alle anderen Schritte nur, wenn sie etwas ändern. */
const IMMER: ReadonlySet<BausteinId> = new Set<BausteinId>(["staerke", "rolle", "form", "moral", "formkarte"]);
const WORT: Partial<Record<BausteinId, string>> = { formkarte: "Karten", verletzung: "Verletzt" };
/** Kleiner als das sieht man in einer Nachkommastelle nicht. */
const SICHTBAR_AB = 0.05;

/** Die große Zahl der Karte: Stärke im Slot (mit Rollenaufschlag), sonst der Arena-Wert. */
export function platzZahl(a: ArenaWertAufschluesselung): number {
  return a.rolle?.eignungImSlot ?? a.arenaWert;
}

/** Woraus die große Zahl besteht. Die Summe aller `wert` ergibt `platzZahl(a)`. */
export function platzBausteine(a: ArenaWertAufschluesselung): PlatzBaustein[] {
  const alle: PlatzBaustein[] = [
    { id: "staerke", wort: "Stärke", wert: a.basis, satz: "Wie gut der Spieler die Disziplin grundsätzlich kann." },
    { id: "rolle", wort: "Rolle", wert: a.rolle?.aufschlag ?? 0, satz: a.rolle?.text ?? "Keine Rollenpassung für diesen Platz." },
    ...a.schritte.map((s) => ({ id: s.art as BausteinId, wort: WORT[s.art] ?? s.label, wert: s.delta, satz: s.text })),
  ];
  return alle.filter((b) => IMMER.has(b.id) || Math.abs(b.wert) >= SICHTBAR_AB);
}

/** Farbreihenfolge der Formkarten (Chris 21.12. 18:34): Power, Speed, Mental, Social. */
const FARB_RANG: Record<string, number> = { red: 0, green: 1, blue: 2, yellow: 3 };

export type ReihenKarte = { farbe: string; wert: number; passt: boolean; spielerName: string };

/**
 * Zwei Reihen (Chris 21.12. 18:34): Pluskarten mit der Disziplinfarbe zuerst, Minuskarten mit der Disziplinfarbe ganz hinten;
 * sonst Power, Speed, Mental, Social. Innerhalb einer Farbe der größere Betrag zuerst.
 */
export function formkartenReihen<T extends ReihenKarte>(karten: readonly T[]): { plus: T[]; minus: T[] } {
  const ordne = (liste: T[], passendZuerst: boolean) =>
    liste.sort(
      (a, b) =>
        (a.passt === b.passt ? 0 : a.passt === passendZuerst ? -1 : 1) ||
        (FARB_RANG[a.farbe] ?? 9) - (FARB_RANG[b.farbe] ?? 9) ||
        Math.abs(b.wert) - Math.abs(a.wert) ||
        a.spielerName.localeCompare(b.spielerName, "de"),
    );
  return {
    plus: ordne(karten.filter((k) => k.wert >= 0), true),
    minus: ordne(karten.filter((k) => k.wert < 0), false),
  };
}
