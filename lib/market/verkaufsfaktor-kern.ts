/**
 * VERKAUFSFAKTOR: REINE RECHENSTELLE (19.12.).
 *
 * Aus `transfermarkt-sale-factor.ts` herausgezogen, ohne eine Zahl zu aendern: dieselben Stufenspannen, derselbe Rangbonus, dieselbe Untergrenze.
 * Kein GameState, kein IO. Der Spielstand-Pfad (`buildTransfermarktSaleFactorBreakdown`) und das schnelle Wirtschafts-Modell
 * (`scripts/wirtschafts-modell/`) rechnen beide ueber `verkaufsfaktorFuerRang`: eine Rechenstelle, gezeigt = gebucht = gemessen.
 */

// Retool `calculateSaleFactorAndPriceSaison` bracketDefs (9 brackets).
/**
 * Ab wie vielen Spielern im Bracket der Verkaufsfaktor ueberhaupt greift.
 *
 * GEMELDET VON CHRIS: „der VK Faktor soll schon ab 8 spielern beginnen, zumindest für die top und
 * bottom 2 spieler ungefähr - selbe logik wie bisher aber auch!" — nachgeschaerft: „VK faktoren
 * soll es schon ab 8 spielern im bracket geben."
 *
 * WAS DARUNTER PASSIERT, und warum die Zahl ueberhaupt zaehlt: reicht der Pool nicht, faellt die
 * Rechnung auf `fallback_no_ranked_group` — Faktor exakt 1, Verkaufspreis also gleich Marktwert.
 * Es gibt dann WEDER Auf- noch Abschlag. Bei 15 blieben kleine Brackets damit dauerhaft ohne jede
 * Leistungswirkung im Preis.
 *
 * WARUM 8 DIE KLEINSTE UNBEDENKLICHE ZAHL IST — und nicht 6 oder 5. `getRankBonus` vergibt an die
 * DREI besten (+0,15 / +0,10 / +0,05) und die DREI schlechtesten (−0,05 / −0,10 / −0,15). Beide
 * Baender zusammen brauchen sechs verschiedene Raenge. Bei einem Pool von 6 waeren Rang 3 (+0,05)
 * und Rang 4 (= total−2, −0,05) direkt benachbart, bei 5 fielen sie sogar auf denselben Rang —
 * die erste zutreffende Bedingung gewaenne, und ein Spieler bekaeme willkuerlich Bonus statt
 * Malus. Ab 8 liegen zwei unberuehrte Raenge dazwischen (bei 8: Rang 4 und 5), die Baender sind
 * sauber getrennt. Chris' „ab 8" trifft damit genau die Grenze, ab der die BESTEHENDE Logik ohne
 * Sonderfall traegt — deshalb bleibt `getRankBonus` unveraendert.
 */
export const SALE_FACTOR_MIN_RANK_POOL = 8;

/**
 * Untere Schranke für den Verkaufsfaktor (Verkaufspreis / MW). Die hochwertigen Brackets haben von Natur
 * aus die NIEDRIGSTEN minFactors (0.35–0.55) — d. h. ausgerechnet teure Spieler/Stars könnten für ~35 %
 * ihres MW verkauft werden und das Team verlöre viel Cash. Diese Schranke deckelt den maximalen Abschlag,
 * damit Stars nicht DEUTLICH unter MW verkauft werden (User-Vorgabe). Reduziert zugleich die
 * Buy-high/Sell-low-Reibung, die die Mehrsaison-Ökonomie deflationär macht. ENV-tunebar.
 */
export const MIN_SALE_FACTOR_FLOOR = Number(process.env.OLY_MIN_SALE_FACTOR ?? 0.65) || 0.65;

export const SALE_FACTOR_BRACKET_RANGES = {
  1: { minFactor: 0.35, maxFactor: 1.5 },
  2: { minFactor: 0.4, maxFactor: 1.46 },
  3: { minFactor: 0.45, maxFactor: 1.42 },
  4: { minFactor: 0.5, maxFactor: 1.38 },
  5: { minFactor: 0.55, maxFactor: 1.33 },
  6: { minFactor: 0.6, maxFactor: 1.29 },
  7: { minFactor: 0.66, maxFactor: 1.25 },
  8: { minFactor: 0.72, maxFactor: 1.22 },
  9: { minFactor: 0.75, maxFactor: 1.2 },
} as const;

export function getBracketRange(bracket: number) {
  const normalizedBracket = Math.min(Math.max(bracket, 1), 9) as keyof typeof SALE_FACTOR_BRACKET_RANGES;
  return SALE_FACTOR_BRACKET_RANGES[normalizedBracket];
}

export function isBracketRankPoolEligible(poolSize: number) {
  return poolSize >= SALE_FACTOR_MIN_RANK_POOL;
}

export function getRankBonus(rank: number, total: number) {
  if (rank === 1) {
    return 0.15;
  }
  if (rank === 2) {
    return 0.1;
  }
  if (rank === 3) {
    return 0.05;
  }
  if (rank === total) {
    return -0.15;
  }
  if (rank === total - 1) {
    return -0.1;
  }
  if (rank === total - 2) {
    return -0.05;
  }
  return 0;
}


/**
 * Faktor eines Spielers aus Stufe, Rang (0 = Bester) und Poolgroesse. Unter `SALE_FACTOR_MIN_RANK_POOL` Spielern gilt Faktor 1.
 * Genau die Rechnung aus `buildTransfermarktSaleFactorBreakdown`, ungerundet.
 */
export function verkaufsfaktorFuerRang(bracket: number, rankIndex: number, poolSize: number): { baseFactor: number; rankBonus: number; saleFactor: number } {
  if (!isBracketRankPoolEligible(poolSize)) return { baseFactor: 1, rankBonus: 0, saleFactor: 1 };
  const bracketRange = getBracketRange(bracket);
  const step = (bracketRange.maxFactor - bracketRange.minFactor) / Math.max(1, poolSize - 1);
  const baseFactor = bracketRange.maxFactor - rankIndex * step;
  const rankBonus = getRankBonus(rankIndex + 1, poolSize);
  const saleFactor = Math.max(baseFactor + rankBonus, MIN_SALE_FACTOR_FLOOR);
  return { baseFactor, rankBonus, saleFactor };
}
