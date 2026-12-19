/**
 * SCOUTING-AUFTRÄGE: die Zahlen je Stufe des Scouting Office (13.12., docs/design/scouting-auftraege-kern-13-12.md).
 *
 * Chris, 13.12., wörtlich: „Scouting kostet ein bisschen aber wird günstiger je höher Scouting Gebäude ist. Doch auch ohne gibt es
 * gratis nen Auftrag, je höher desto mehr Aufträge kann man aufgeben.“
 *
 * - Plätze: so viele Aufträge laufen gleichzeitig. Auch ohne Office gibt es einen.
 * - Tempo: so viele neue Spieler sichtet ein Auftrag je Spieltag.
 * - Der ERSTE Auftrag eines Teams ist immer gratis. Jeder weitere kostet eine Gebühr je Spieltag, und die sinkt mit der Stufe.
 * - Reifen: so viel Sicherheit gewinnt ein Fund je Spieltag, solange er in der Fundliste steht (bis `SCOUT_FUND_REIFE_MAX`).
 *
 * Alle Zahlen stehen NUR hier. Einheit C (Gehalt je Saison groß, je Spieltag klein; hier die Gebühr je Spieltag).
 */

export type ScoutAuftragStufe = {
  plaetze: number;
  tempo: number;
  /** C je Spieltag und bezahltem Auftrag (nicht für den ersten Auftrag). */
  gebuehrJeSpieltag: number;
  /** Sicherheit je Spieltag für einen Fund in der Fundliste. */
  reifenJeSpieltag: number;
};

export const SCOUT_AUFTRAG_STUFEN: readonly ScoutAuftragStufe[] = [
  { plaetze: 1, tempo: 1, gebuehrJeSpieltag: 0, reifenJeSpieltag: 4 },
  { plaetze: 2, tempo: 1, gebuehrJeSpieltag: 0.2, reifenJeSpieltag: 6 },
  { plaetze: 2, tempo: 2, gebuehrJeSpieltag: 0.16, reifenJeSpieltag: 8 },
  { plaetze: 3, tempo: 2, gebuehrJeSpieltag: 0.12, reifenJeSpieltag: 10 },
  { plaetze: 3, tempo: 3, gebuehrJeSpieltag: 0.08, reifenJeSpieltag: 13 },
  { plaetze: 4, tempo: 3, gebuehrJeSpieltag: 0.05, reifenJeSpieltag: 16 },
] as const;

/** Sicherheit, die jede Sichtung sofort gibt: eine Wissensstufe mehr (der Kurzbericht). */
export const SCOUT_SICHTUNG_SICHERHEIT = 25;
/** Ein Fund reift in der Fundliste höchstens bis hierher (voll aufgedeckt wird er über die Wunschliste). */
export const SCOUT_FUND_REIFE_MAX = 50;
export const SCOUT_FUNDE_MAX = 10;
export const SCOUT_KNAPP_MAX = 5;
/** „Knapp daneben“: die obere Grenze des gezeigten Bereichs liegt höchstens so weit unter dem Ziel. */
export const SCOUT_KNAPP_ABSTAND = 10;
export const SCOUT_STAERKEN_MAX = 2;
/**
 * WISSEN FÜR ALLE GESICHTETEN (Chris, 14.12.): jeder gesichtete Spieler bringt den Kurzbericht, auch wenn er nicht passt (dann mit Grund);
 * nur Funde reifen weiter. Das Wissen verblasst: je `SCOUT_VERBLASSEN_ANTEIL` einer Saison ohne neue Sichtung geht eine Wissensstufe
 * (25 Sicherheit) verloren, also ist der Kurzbericht nach etwa einer Saison wieder unscharf (Bereiche werden stufenweise breiter).
 */
export const SCOUT_WISSENSSTUFE = 25;
export const SCOUT_VERBLASSEN_ANTEIL = 0.8;
/** Höchstens so viele Kurzberichte (Records außerhalb der Fundlisten) je Team, damit der Spielstand nicht wächst; die schwächsten und ältesten fallen zuerst. */
export const SCOUT_KURZBERICHT_MAX = 60;
/** Stufen der verdeckten Stärken. */
export const SCOUT_STAERKE_SCHWELLE = { solide: 55, stark: 65, spitze: 75 } as const;

/**
 * SCOUT-TEMPO (Chris, 18.12.: „vielleicht muss man das Scouting auch nochmal verbessern, dass man mehr gescoutet bekommt“): mit dem Stempel
 * `scoutTempo` „neu“ sichtet ein Auftrag je Spieltag mehr Spieler (Stufe 0 bis 5), Plätze, Gebühren und Reifen bleiben. Damit das Wissen
 * nicht den Spielstand aufbläht, darf es auch mehr Kurzberichte je Team geben (`SCOUT_KURZBERICHT_MAX_NEU`).
 */
export const SCOUT_TEMPO_NEU: readonly number[] = [2, 3, 4, 5, 6, 8] as const;
export const SCOUT_KURZBERICHT_MAX_NEU = 100;

export function scoutAuftragStufe(buerostufe: number, tempoNeu = false): ScoutAuftragStufe {
  const index = Math.min(SCOUT_AUFTRAG_STUFEN.length - 1, Math.max(0, Math.floor(Number.isFinite(buerostufe) ? buerostufe : 0)));
  const basis = SCOUT_AUFTRAG_STUFEN[index]!;
  return tempoNeu ? { ...basis, tempo: SCOUT_TEMPO_NEU[index] ?? basis.tempo } : basis;
}

/** Gebühr je Spieltag für `bezahlteAuftraege` laufende bezahlte Aufträge, auf 0,01 C gerundet (der Rest wird in `scout-auftraege.ts` übertragen). */
export function scoutAuftragGebuehr(buerostufe: number, bezahlteAuftraege: number): number {
  const stufe = scoutAuftragStufe(buerostufe);
  return Math.round(stufe.gebuehrJeSpieltag * Math.max(0, bezahlteAuftraege) * 100) / 100;
}
