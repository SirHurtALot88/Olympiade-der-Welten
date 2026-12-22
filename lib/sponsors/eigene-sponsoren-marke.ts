/**
 * EIGENE SPONSOREN NACH MARKE (21.12., Stempel `eigeneSponsoren`, Konzept `transferwelt/sponsoren-neu-fable-20-12.md` Abschnitt 3, Schritt S6): REINE RECHENSCHICHT, kein GameState, kein IO.
 *
 * Der feste Topf (`festerEigenerTopf`) bestimmt nur die SUMME der eigenen Sponsoren der Welt. Wer wie viel davon bekommt, haengt an der Marke des Klubs, nicht an Gehaltern oder Kasse:
 *
 *   Anteil_i ~ Liga-Sicht_L x (Stadt + (1 - Stadt) x m_i / Mittel(m))      Summe aller Anteile = 1
 *   m_i      = Summe_k g_k x (x_ik / Mittel_k(x)) ^ Exponent               k = Ruf, Fans, Stars, Beliebtheit
 *
 * - Stadt-Sponsoren (25 %): gleich fuer alle Klubs einer Liga, der Sockel des kleinsten Klubs (kein harter Deckel, nur ein Boden).
 * - Marke (75 %): Ruf 45 % (traege: Mittel der letzten drei Saisons 50/30/20), Fans 25 %, Stars 10 % (die zwei teuersten Spieler des Kaders), Beliebtheit 20 % (Werbegeld des Kaders = Marketing).
 * - Exponent 0,8 auf jede Zutat (Verhaeltnis zum Weltschnitt): die Spitze laeuft nicht davon, ohne Deckel (Ausreisser sind gewollt).
 * - Liga-Sicht: Liga 2 zaehlt mit 50 % (der Ruf enthaelt die Liga schon, das ist nur ein Zuschlag, kein zweiter grosser Abschlag).
 *
 * Marketing wirkt ueber Beliebtheit (Werbegeld aller Spieler, `marketingTeamUebersicht().werbegeld`) und zusaetzlich ueber den Werbewert im Ruf ab Saison 2.
 */

export const EIGENE_SPONSOREN_MARKE = {
  /** Anteil der Stadt-Sponsoren am Topf (gleich je Klub einer Liga). */
  stadt: 0.25,
  /** Exponent auf jede Zutat (Verhaeltnis zum Weltschnitt). */
  exponent: 0.8,
  /** Gewichte der Zutaten (Summe 1). */
  gewichte: { ruf: 0.45, fans: 0.25, stars: 0.1, beliebtheit: 0.2 } as const,
  /** Liga-Sicht je Liga (Liga 2 zaehlt mit 50 %). */
  ligaSicht: { 1: 1, 2: 0.5 } as Record<1 | 2, number>,
  /** Ruf: Gewichte der letzten drei Saisons (aktuelle, vorige, vorvorige). */
  rufMittel: [0.5, 0.3, 0.2] as readonly number[],
  /** Stars: so viele teuerste Spieler zaehlen. */
  starsAnzahl: 2,
  /** Beliebtheit: Anteil des Marketing-Werbewerts (Rest: Beliebtheit der Teamidentitaet x 10). */
  werbeAnteil: 0.5,
  /** Unter diesem Liga-Mittel des Werbegelds (C) ist das Marketing noch nicht angelaufen (frischer Kader, Spieltag 1 bis 3): Werbewert neutral 50 statt Rauschen. */
  werbeMindestMittel: 1,
} as const;

export type MarkenZutaten = { ruf: number; fans: number; stars: number; beliebtheit: number };
export type MarkenTeam = { teamId: string; liga: 1 | 2; marke: MarkenZutaten };

const SCHLUESSEL = ["ruf", "fans", "stars", "beliebtheit"] as const;

/** Ruf als gewichtetes Mittel der letzten drei Saisons (aktuelle zuerst); fehlende Saisons fallen aus, die Gewichte rechnen sich auf 100 % hoch. */
export function rufTraege(aktuell: number, vorherNeuesteZuerst: readonly number[] | undefined): number {
  const werte = [aktuell, ...(vorherNeuesteZuerst ?? [])].filter((w) => Number.isFinite(w)).slice(0, EIGENE_SPONSOREN_MARKE.rufMittel.length);
  if (werte.length === 0) return 0;
  const g = EIGENE_SPONSOREN_MARKE.rufMittel.slice(0, werte.length);
  const summe = g.reduce((a, b) => a + b, 0);
  return werte.reduce((s, w, i) => s + w * g[i]!, 0) / summe;
}

/**
 * Beliebtheit 0..100 aus Teamidentitaet (1..10, x 10) und Marketing: der Werbewert (Werbegeld des Kaders gegen das Liga-Mittel, -1..1 wie im Ruf) zur Haelfte. Das Werbegeld selbst ist sehr
 * schief (0,5 bis 30 C im selben Spielstand); ungedaempft machte es 20 % der Marke zum Zufall. Die Zahl ist beschraenkt, Marketing wirkt sichtbar, aber nicht allein.
 */
export function beliebtheitZutat(popularitaet: number, werbegeld: number, ligaMittelWerbegeld: number): number {
  const identitaet = Math.min(100, Math.max(0, popularitaet * 10));
  const z = ligaMittelWerbegeld >= EIGENE_SPONSOREN_MARKE.werbeMindestMittel ? Math.min(1, Math.max(-1, (werbegeld / ligaMittelWerbegeld - 1) / 0.5)) : 0;
  const werbewert = 50 + 50 * z;
  const a = EIGENE_SPONSOREN_MARKE.werbeAnteil;
  return (1 - a) * identitaet + a * werbewert;
}

/** Stars: Summe der Marktwerte der teuersten Spieler des Kaders (so viele wie `starsAnzahl`). */
export function starsWert(marktwerte: readonly number[]): number {
  return [...marktwerte]
    .filter((w) => Number.isFinite(w) && w > 0)
    .sort((a, b) => b - a)
    .slice(0, EIGENE_SPONSOREN_MARKE.starsAnzahl)
    .reduce((a, b) => a + b, 0);
}

/** Markenindex je Team: gewichtete Summe der Verhaeltnisse zum Weltschnitt hoch Exponent (Weltschnitt je Zutat ueber alle Teams, beide Ligen). */
export function markenIndex(teams: readonly MarkenTeam[]): Record<string, number> {
  const g = EIGENE_SPONSOREN_MARKE.gewichte;
  const n = Math.max(1, teams.length);
  const mittel = Object.fromEntries(SCHLUESSEL.map((k) => [k, teams.reduce((s, t) => s + Math.max(0, t.marke[k]), 0) / n])) as Record<(typeof SCHLUESSEL)[number], number>;
  const aus: Record<string, number> = {};
  for (const t of teams) {
    aus[t.teamId] = SCHLUESSEL.reduce((s, k) => {
      const verhaeltnis = mittel[k] > 1e-9 ? Math.max(0, t.marke[k]) / mittel[k] : 1;
      return s + g[k] * Math.pow(verhaeltnis, EIGENE_SPONSOREN_MARKE.exponent);
    }, 0);
  }
  return aus;
}

/** Anteil je Team am Topf der eigenen Sponsoren (Summe genau 1; leer ohne Teams). */
export function markenAnteile(teams: readonly MarkenTeam[], ligaSicht2: number = EIGENE_SPONSOREN_MARKE.ligaSicht[2]): Record<string, number> {
  if (teams.length === 0) return {};
  const m = markenIndex(teams);
  const mMittel = teams.reduce((s, t) => s + m[t.teamId]!, 0) / teams.length;
  const s = EIGENE_SPONSOREN_MARKE.stadt;
  const gewicht: Record<string, number> = {};
  for (const t of teams) {
    const marke = mMittel > 1e-9 ? m[t.teamId]! / mMittel : 1;
    gewicht[t.teamId] = (t.liga === 2 ? ligaSicht2 : EIGENE_SPONSOREN_MARKE.ligaSicht[1]) * (s + (1 - s) * marke);
  }
  const summe = Object.values(gewicht).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(gewicht).map(([id, w]) => [id, w / summe]));
}
