/**
 * TAUSCHTIPP der Taktikseite (02.01.): der beste Tausch ZWISCHEN den beiden Disziplinen des Spieltags, mit Gewinn und
 * Verlust je Seite. Rechnet nur mit den Zahlen, die auf den Karten stehen (echte Stärke), ändert keine Wertung.
 * „Deutlich mehr“: der Gewinn ist mindestens `TAUSCH_DEUTLICH_MIN` größer als der Verlust.
 */
export const TAUSCH_DEUTLICH_MIN = 3;

const zehntel = (x: number) => Math.round(x * 10) / 10;

export type TauschtippSeite = { slotKey: string; seite: "d1" | "d2"; spielerId: string; delta: number };

export type Tauschtipp = {
  /** Neue Belegung beider Plätze (Slot -> Spieler). */
  neu: Record<string, string>;
  /** Wo es mehr bringt (delta > 0). */
  gewinn: TauschtippSeite;
  /** Wo es kostet (delta <= 0) oder ebenfalls bringt. */
  verlust: TauschtippSeite;
  netto: number;
};

export function findeTauschtipp(input: {
  slots: ReadonlyArray<{ key: string; seite: "d1" | "d2" }>;
  belegung: Readonly<Record<string, string | null | undefined>>;
  wert: (spielerId: string, slotKey: string) => number | null;
  /** Verletzt, gesperrt, falscher Kapitän oder ohne Wert: kein Vorschlag. */
  kannSpielen: (spielerId: string, slotKey: string) => boolean;
  /** Zu müde für den Platz (z. B. rotes Verletzungsrisiko nach dem Einsatz): kein Vorschlag. */
  zuMuede?: (spielerId: string, slotKey: string) => boolean;
  mindestens?: number;
}): Tauschtipp | null {
  const { slots, belegung, wert, kannSpielen, zuMuede, mindestens = TAUSCH_DEUTLICH_MIN } = input;
  let bester: Tauschtipp | null = null;
  const erste = slots.filter((s) => s.seite === "d1");
  const zweite = slots.filter((s) => s.seite === "d2");
  for (const a of erste) {
    for (const b of zweite) {
      const idA = belegung[a.key];
      const idB = belegung[b.key];
      if (!idA || !idB || idA === idB) continue;
      if (!kannSpielen(idB, a.key) || !kannSpielen(idA, b.key)) continue;
      if (zuMuede?.(idB, a.key) || zuMuede?.(idA, b.key)) continue;
      const altA = wert(idA, a.key);
      const altB = wert(idB, b.key);
      const neuA = wert(idB, a.key);
      const neuB = wert(idA, b.key);
      if (altA == null || altB == null || neuA == null || neuB == null) continue;
      const deltaA = zehntel(zehntel(neuA) - zehntel(altA));
      const deltaB = zehntel(zehntel(neuB) - zehntel(altB));
      const netto = zehntel(deltaA + deltaB);
      if (netto < mindestens || (bester && netto <= bester.netto)) continue;
      const seiteA: TauschtippSeite = { slotKey: a.key, seite: "d1", spielerId: idB, delta: deltaA };
      const seiteB: TauschtippSeite = { slotKey: b.key, seite: "d2", spielerId: idA, delta: deltaB };
      const [gewinn, verlust] = deltaA >= deltaB ? [seiteA, seiteB] : [seiteB, seiteA];
      bester = { neu: { [a.key]: idB, [b.key]: idA }, gewinn, verlust, netto };
    }
  }
  return bester;
}
