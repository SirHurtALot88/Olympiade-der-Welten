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
  /** Sicherheit, die jede Sichtung sofort gibt (der Kurzbericht). */
  sichtSicherheit: number;
};

export const SCOUT_AUFTRAG_STUFEN: readonly ScoutAuftragStufe[] = [
  { plaetze: 1, tempo: 1, gebuehrJeSpieltag: 0, reifenJeSpieltag: 4, sichtSicherheit: 25 },
  { plaetze: 2, tempo: 1, gebuehrJeSpieltag: 0.2, reifenJeSpieltag: 6, sichtSicherheit: 25 },
  { plaetze: 2, tempo: 2, gebuehrJeSpieltag: 0.16, reifenJeSpieltag: 8, sichtSicherheit: 25 },
  { plaetze: 3, tempo: 2, gebuehrJeSpieltag: 0.12, reifenJeSpieltag: 10, sichtSicherheit: 25 },
  { plaetze: 3, tempo: 3, gebuehrJeSpieltag: 0.08, reifenJeSpieltag: 13, sichtSicherheit: 25 },
  { plaetze: 4, tempo: 3, gebuehrJeSpieltag: 0.05, reifenJeSpieltag: 16, sichtSicherheit: 25 },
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
/**
 * KENNENLERNEN IM DUELL (Chris, 21.12.: „man sollte immer automatisch ein bisschen die Teams scouten, gegen die man im Match aufläuft, also die aktiven Spieler lernt man automatisch etwas kennen“).
 * Wer an einem Spieltag gegen ein Team antritt, lernt dessen EINGESETZTE Spieler (mindestens eine Disziplin gewertet) um `SCOUT_DUELL_GEWINN` Sicherheit kennen (eine Wissensstufe, wie ein Kurzbericht);
 * mehrere Duelle innerhalb des Verblassens addieren sich bis `SCOUT_DUELL_MAX`. Es verblasst wie jede Sichtung (`SCOUT_VERBLASSEN_ANTEIL`) und gilt für Menschen- und KI-Teams gleich.
 * Gegen das Wissen aus Aufträgen zählt das Größere, es stapelt nicht. Je Team höchstens `SCOUT_DUELL_JE_TEAM_MAX` Einträge, damit der Spielstand nicht wächst.
 */
export const SCOUT_DUELL_GEWINN = 25;
export const SCOUT_DUELL_MAX = 50;
export const SCOUT_DUELL_JE_TEAM_MAX = 100;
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

/**
 * SCOUT-TEMPO „schnell“ (Chris, 19.12.: „kann nicht 7 Seasons dauern nen Auftrag fertig zu bekommen“): ohne Office 4 Spieler je Spieltag, je
 * Office-Stufe einer mehr (Stufe 0 bis 5: 4 bis 9). Jede Sichtung gibt 40 Sicherheit statt 25, also gleich die Wissensstufe 1 (statt 0); die
 * Office-Stufe kommt bei der Wissensstufe noch obendrauf (Stufe + Sicherheit/25), darum steigt die Sicherheit je Sichtung NICHT mit der Stufe
 * (sonst würde die Stufe doppelt zählen und der Nebel schon bei Stufe 3 ganz verschwinden). Plätze, Gebühren und Reifen bleiben.
 * Richtwert: ohne Office sichtet der Scout in 5 Spieltagen 20 Spieler, die vielversprechendsten zuerst (Reihenfolge nach der vernebelten Sicht).
 */
export const SCOUT_TEMPO_SCHNELL: readonly number[] = [4, 5, 6, 7, 8, 9] as const;
export const SCOUT_SICHT_SICHERHEIT_SCHNELL = 40;
/** Nach so vielen Spieltagen zeigt die Vorschau, wie viele Spieler der Scout schon gesichtet hat. */
export const SCOUT_VORSCHAU_SPIELTAGE = 5;

export type ScoutTempoModus = "alt" | "neu" | "schnell";

export function scoutAuftragStufe(buerostufe: number, modus: ScoutTempoModus | boolean = "alt"): ScoutAuftragStufe {
  const index = Math.min(SCOUT_AUFTRAG_STUFEN.length - 1, Math.max(0, Math.floor(Number.isFinite(buerostufe) ? buerostufe : 0)));
  const basis = SCOUT_AUFTRAG_STUFEN[index]!;
  const art: ScoutTempoModus = modus === true ? "neu" : modus === false ? "alt" : modus;
  if (art === "schnell") return { ...basis, tempo: SCOUT_TEMPO_SCHNELL[index] ?? basis.tempo, sichtSicherheit: SCOUT_SICHT_SICHERHEIT_SCHNELL };
  return art === "neu" ? { ...basis, tempo: SCOUT_TEMPO_NEU[index] ?? basis.tempo } : basis;
}

/** Gebühr je Spieltag für `bezahlteAuftraege` laufende bezahlte Aufträge, auf 0,01 C gerundet (der Rest wird in `scout-auftraege.ts` übertragen). */
export function scoutAuftragGebuehr(buerostufe: number, bezahlteAuftraege: number): number {
  const stufe = scoutAuftragStufe(buerostufe);
  return Math.round(stufe.gebuehrJeSpieltag * Math.max(0, bezahlteAuftraege) * 100) / 100;
}

/**
 * SCOUT-TRUPP (Chris, 18.12.: Scouts als Größe, die man auf Aufträge verteilt; höchstens 5 Aufträge; Stempel `scoutTrupp`, Plan
 * `/mnt/project-files/scouting-check/fix3/plan-scouts-verteilen.md`, PM-Entscheide 19.12.): das Office gibt keine Auftrags-Plätze und kein Tempo mehr,
 * sondern einen Trupp. Er hat 5 Scouts und 2 mehr je Office-Stufe (5/7/9/11/13/15). Jeder Scout sichtet je Spieltag `SCOUT_SICHTUNGEN_JE_SCOUT`
 * Spieler in dem Auftrag, dem er zugeteilt ist. Bis zu `SCOUT_AUFTRAEGE_MAX` Aufträge laufen gleichzeitig, egal welche Stufe.
 * GEBÜHR (PM-Entscheid 19.12.): bis `SCOUT_TRUPP_GRATIS` Scouts kostet der Trupp nichts, jeder Scout darüber kostet `SCOUT_TRUPP_GEBUEHR_JE_SCOUT` C je
 * Spieltag (bei Stufe 5 also 10 Scouts über der Grenze, 0,2 C je Spieltag; die alte Gebühr je Auftrag entfällt). Reicht die Kasse nicht, arbeiten an
 * dem Spieltag nur die gratis Scouts. Alle Zahlen stehen NUR hier.
 */
export const SCOUT_TRUPP_BASIS = 5;
export const SCOUT_TRUPP_JE_STUFE = 2;
export const SCOUT_SICHTUNGEN_JE_SCOUT = 2;
export const SCOUT_AUFTRAEGE_MAX = 5;
export const SCOUT_TRUPP_GRATIS = 5;
export const SCOUT_TRUPP_GEBUEHR_JE_SCOUT = 0.02;

/** Scouts im Trupp bei dieser Office-Stufe (0 bis 5): 5/7/9/11/13/15. */
export function scoutTruppGroesse(buerostufe: number): number {
  const stufe = Math.min(SCOUT_AUFTRAG_STUFEN.length - 1, Math.max(0, Math.floor(Number.isFinite(buerostufe) ? buerostufe : 0)));
  return SCOUT_TRUPP_BASIS + SCOUT_TRUPP_JE_STUFE * stufe;
}

/** Scouts über der gratis Grenze: nur sie kosten etwas. */
export function scoutTruppBezahlte(scouts: number): number {
  return Math.max(0, Math.floor(scouts) - SCOUT_TRUPP_GRATIS);
}

/** Gebühr je Spieltag für einen Trupp dieser Größe, auf 0,001 C gerundet (Rundungsrest trägt `scout-auftraege.ts`). */
export function scoutTruppGebuehr(scouts: number): number {
  return Math.round(scoutTruppBezahlte(scouts) * SCOUT_TRUPP_GEBUEHR_JE_SCOUT * 1000) / 1000;
}
