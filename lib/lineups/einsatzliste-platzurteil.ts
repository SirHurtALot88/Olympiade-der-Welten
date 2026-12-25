/**
 * Anzeige der Einsatzliste (Chris, 25.12.): welcher Platz ist der beste für den gewählten Spieler, und wo bringt ein Tausch
 * wirklich etwas. Rechnet nur mit den Zahlen, die auf den Karten stehen (echte Stärke, Ausdauerkosten); ändert keine Wertung.
 */

/** „Fast so gut, schont ihn“: höchstens so viel schwächer als der beste Platz … */
export const FAST_SO_GUT_ABSTAND = 1.0;
/** … und mindestens so viel weniger Ausdauer. */
export const FAST_SO_GUT_ERSPARNIS = 2.0;
/** „Besser möglich“ erst ab so viel Gewinn an echter Stärke für die ganze Aufstellung. */
export const TAUSCH_MINDESTGEWINN = 1.0;

/** Verglichen wird, was angezeigt wird: eine Nachkommastelle. */
const zehntel = (x: number) => Math.round(x * 10) / 10;

export type PlatzUrteil = {
  art: "bester" | "schont" | "rest";
  /** Wie viel schwächer als der beste Platz (>= 0). */
  abstand: number;
  /** Wie viel weniger Ausdauer als der beste Platz (negativ = kostet mehr); null ohne Ausdauerzahl. */
  ersparnis: number | null;
};

/** Urteil je Platz für EINEN Spieler. Genau ein Platz ist der beste (Gleichstand: der schonendere, dann der erste). */
export function urteilePlaetze(plaetze: ReadonlyArray<{ key: string; wert: number | null; last: number | null }>): Map<string, PlatzUrteil> {
  const urteile = new Map<string, PlatzUrteil>();
  const mitWert = plaetze.flatMap((p) => (p.wert == null ? [] : [{ key: p.key, wert: zehntel(p.wert), last: p.last == null ? null : zehntel(p.last) }]));
  if (mitWert.length === 0) return urteile;
  const bester = mitWert.reduce((a, b) => (b.wert > a.wert || (b.wert === a.wert && (b.last ?? Infinity) < (a.last ?? Infinity)) ? b : a));
  for (const p of mitWert) {
    const abstand = zehntel(bester.wert - p.wert);
    const ersparnis = p.last != null && bester.last != null ? zehntel(bester.last - p.last) : null;
    const art = p.key === bester.key ? "bester" : abstand <= FAST_SO_GUT_ABSTAND && ersparnis != null && ersparnis >= FAST_SO_GUT_ERSPARNIS ? "schont" : "rest";
    urteile.set(p.key, { art, abstand, ersparnis });
  }
  return urteile;
}

export type Tausch = {
  /** Wer statt des jetzigen Spielers auf diesen Platz sollte. */
  spielerId: string;
  /** Platz, den er heute hat (dann tauschen die beiden); null = er ist frei. */
  vonSlot: string | null;
  /** Gewinn an echter Stärke für die ganze Aufstellung. */
  gewinn: number;
};

/**
 * Je besetztem Platz höchstens ein Vorschlag: ein freier Spieler statt des jetzigen, oder zwei Gesetzte tauschen. Jeder Spieler
 * kommt nur einmal vor (der größte Gewinn zuerst), damit nicht derselbe Name auf jeder Karte steht.
 */
export function findeTausche(input: {
  slotKeys: ReadonlyArray<string>;
  belegung: Readonly<Record<string, string | null | undefined>>;
  spielerIds: ReadonlyArray<string>;
  wert: (spielerId: string, slotKey: string) => number | null;
  kannSpielen: (spielerId: string, slotKey: string) => boolean;
}): Map<string, Tausch> {
  const { slotKeys, belegung, spielerIds, wert, kannSpielen } = input;
  const platzVon = new Map<string, string>();
  for (const key of slotKeys) {
    const id = belegung[key];
    if (id) platzVon.set(id, key);
  }
  const alle: Array<Tausch & { slotKey: string; alt: string }> = [];
  for (const slotKey of slotKeys) {
    const alt = belegung[slotKey];
    const altWert = alt ? wert(alt, slotKey) : null;
    if (!alt || altWert == null) continue;
    for (const spielerId of spielerIds) {
      if (spielerId === alt || !kannSpielen(spielerId, slotKey)) continue;
      const neuWert = wert(spielerId, slotKey);
      if (neuWert == null) continue;
      const vonSlot = platzVon.get(spielerId) ?? null;
      let gewinn = zehntel(neuWert) - zehntel(altWert);
      if (vonSlot) {
        if (!kannSpielen(alt, vonSlot)) continue;
        const altDort = wert(alt, vonSlot);
        const neuDort = wert(spielerId, vonSlot);
        if (altDort == null || neuDort == null) continue;
        gewinn += zehntel(altDort) - zehntel(neuDort);
      }
      gewinn = zehntel(gewinn);
      if (gewinn >= TAUSCH_MINDESTGEWINN) alle.push({ slotKey, alt, spielerId, vonSlot, gewinn });
    }
  }
  alle.sort((a, b) => b.gewinn - a.gewinn);
  const vergeben = new Set<string>();
  const tausche = new Map<string, Tausch>();
  for (const t of alle) {
    if (tausche.has(t.slotKey) || vergeben.has(t.alt) || vergeben.has(t.spielerId)) continue;
    vergeben.add(t.alt);
    vergeben.add(t.spielerId);
    tausche.set(t.slotKey, { spielerId: t.spielerId, vonSlot: t.vonSlot, gewinn: t.gewinn });
  }
  return tausche;
}
