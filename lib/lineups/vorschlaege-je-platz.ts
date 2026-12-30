/**
 * Vorschläge für die freien Plätze einer Disziplin: jeder Spieler höchstens einmal. Ohne das stand derselbe beste Spieler auf allen
 * sechs Plätzen (Prüfrun 30.12., Showcase). Vergeben wird von der stärksten Paarung abwärts; wer pausieren sollte, kommt erst zuletzt.
 */
export function vorschlaegeJePlatz<K extends { id: string; wert: number }>(
  plaetze: ReadonlyArray<{ key: string; kandidaten: readonly K[] }>,
  pausiert: (spielerId: string) => boolean = () => false,
): Map<string, K> {
  const paare = plaetze.flatMap((platz, nr) => platz.kandidaten.map((k, rang) => ({ key: platz.key, k, nr, rang })));
  paare.sort((a, b) => Number(pausiert(a.k.id)) - Number(pausiert(b.k.id)) || b.k.wert - a.k.wert || a.nr - b.nr || a.rang - b.rang);
  const ergebnis = new Map<string, K>();
  const vergeben = new Set<string>();
  for (const paar of paare) {
    if (ergebnis.has(paar.key) || vergeben.has(paar.k.id)) continue;
    ergebnis.set(paar.key, paar.k);
    vergeben.add(paar.k.id);
  }
  return ergebnis;
}
