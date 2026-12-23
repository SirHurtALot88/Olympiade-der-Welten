/**
 * KARTENRASTER DES TEAMPROFILS (Chris, 23.12.): wie viele Spalten die Bilderansicht fremder Kader bekommt, damit alle Karten ohne
 * Scrollen in die Fläche passen und so groß wie möglich sind. Gewählt wird die Spaltenzahl mit der größten Porträtfläche (Karte
 * etwa 3 : 4); bei Gleichstand die mit weniger leeren Plätzen. Reine Anzeige.
 */
export const KARTEN_SEITENVERHAELTNIS = 0.75;

export function ueberblickKartenRaster(anzahl: number, breite: number, hoehe: number, luecke = 8): { spalten: number; zeilen: number } {
  const n = Math.max(1, Math.floor(anzahl));
  // Ohne Maße (erster Aufbau, Test ohne Layout): zwei bis drei Reihen.
  if (!(breite > 0) || !(hoehe > 0)) {
    const zeilen = n <= 7 ? 1 : n <= 14 ? 2 : 3;
    return { spalten: Math.ceil(n / zeilen), zeilen };
  }
  let beste = { spalten: n, zeilen: 1, groesse: -1, frei: Number.POSITIVE_INFINITY };
  for (let spalten = 1; spalten <= n; spalten += 1) {
    const zeilen = Math.ceil(n / spalten);
    const w = (breite - luecke * (spalten - 1)) / spalten;
    const h = (hoehe - luecke * (zeilen - 1)) / zeilen;
    const groesse = Math.min(w, h * KARTEN_SEITENVERHAELTNIS);
    const frei = spalten * zeilen - n;
    if (groesse > beste.groesse + 0.5 || (groesse > beste.groesse - 0.5 && frei < beste.frei)) beste = { spalten, zeilen, groesse, frei };
  }
  return { spalten: beste.spalten, zeilen: beste.zeilen };
}
