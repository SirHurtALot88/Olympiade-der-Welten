/**
 * ROHWERT -> GEBUCHTE PP EINES SPIELTAGS (22.12.), nur fuer den laufenden Impact im Arena-HUD.
 *
 * Der Spieltag ist vor dem Zuschauen gerechnet. Die Anzeige rechnet ihren laufenden Rohwert ueber die Paare (Rohwert, gebuchte PP)
 * ALLER Eingesetzten dieser Disziplin um, damit sie beim Abpfiff genau auf der Buchung steht (vorher ueber die gezogenen Referenzen:
 * Sprung Mitte 0,22 PP). Die Paare tragen keine Spieler: aus der laufenden Anzeige laesst sich nichts ueber das eigene Ende ablesen,
 * sie haengt nur am sichtbaren Stand und an der Erwartung. Liest die Buchung, schreibt nichts.
 */

/** Je Rolle aufsteigend nach Rohwert. Torwarte rechnen gegen eine eigene Referenz, deshalb getrennt. */
export type PpTagesKurve = { feld: Array<[rohwert: number, pp: number]>; torwart: Array<[rohwert: number, pp: number]> };

/** Darunter beschreibt eine Rolle den Tag nicht: die Anzeige nimmt dann ihren bisherigen Weg. */
export const PP_TAGES_KURVE_MINDEST_WERTE = 16;

export function baueTagesPpKurve(
  eintraege: Iterable<{ playerId: string | null; wert: number; torwart?: boolean }>,
  ppJeSpieler: ReadonlyMap<string, number>,
): PpTagesKurve {
  const rollen = [new Map<number, number[]>(), new Map<number, number[]>()] as const;
  for (const e of eintraege) {
    const pp = e.playerId === null ? undefined : ppJeSpieler.get(e.playerId);
    if (pp === undefined || !Number.isFinite(e.wert)) continue;
    const je = rollen[e.torwart ? 1 : 0];
    const liste = je.get(e.wert);
    if (liste) liste.push(pp);
    else je.set(e.wert, [pp]);
  }
  // Die Mindestzahl zaehlt Einsaetze, nicht verschiedene Werte: Climbing hat nur zehn Stufen und braucht die Kurve trotzdem.
  const sortiert = (je: ReadonlyMap<number, number[]>) =>
    [...je.values()].reduce((n, pps) => n + pps.length, 0) < PP_TAGES_KURVE_MINDEST_WERTE
      ? []
      : [...je].sort((a, b) => a[0] - b[0]).map(([wert, pps]): [number, number] => [wert, pps.reduce((s, x) => s + x, 0) / pps.length]);
  return { feld: sortiert(rollen[0]), torwart: sortiert(rollen[1]) };
}

/** Linear zwischen den Paaren, ausserhalb der Randwert. `null` ohne Kurve fuer diese Rolle. */
export function ppAusTagesKurve(kurve: PpTagesKurve | null | undefined, wert: number, torwart: boolean): number | null {
  const punkte = torwart ? kurve?.torwart : kurve?.feld;
  if (!punkte || punkte.length === 0 || !Number.isFinite(wert)) return null;
  if (wert <= punkte[0]![0]) return punkte[0]![1];
  if (wert >= punkte[punkte.length - 1]![0]) return punkte[punkte.length - 1]![1];
  let unten = 0;
  let oben = punkte.length - 1;
  while (oben - unten > 1) {
    const mitte = (unten + oben) >> 1;
    if (punkte[mitte]![0] <= wert) unten = mitte;
    else oben = mitte;
  }
  const [x0, y0] = punkte[unten]!;
  const [x1, y1] = punkte[oben]!;
  return y0 + ((y1 - y0) * (wert - x0)) / (x1 - x0);
}
