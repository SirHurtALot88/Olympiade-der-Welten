/**
 * LIGAGELD: REINE RECHENSCHICHT (20.12., Gehaltskonzept Schritt 1, Doku `docs/regeln/ligageld.md`).
 *
 * Kein GameState, kein IO, kein Zufall. Der Sponsor-Topf bekommt einen Partner: das Ligageld (unser TV-Geld). Es haengt an Weltfaktor und Geldkraft, NICHT mehr an den
 * Gehaeltern der Liga, und besteht aus zwei Teilen:
 *
 *   Sockel       `LIGAGELD.sockelAnteil` (50 %) der Liga-Mitte, GLEICH fuer alle Klubs der Liga, je Spieltag zu 1/N gezahlt.
 *   Preisgeld    der Rest, am SAISONENDE nach dem in DIESER Saison in DIESER Liga erreichten Platz, linear vom Ersten bis zum Letzten
 *                (Platz 1 bekommt mit dem Sockel das Dreifache von Platz 20).
 *
 * Liga 2 bekommt die Haelfte von Liga 1. Kein Fallschirm, keine Aufsteiger-Praemie, keine Sonderrolle fuer Neulinge: ein Absteiger bekommt in seinem Abstiegsjahr noch
 * den vollen Liga-1-Sockel, ein Aufsteiger in der ersten Liga-1-Saison den Liga-1-Sockel und am Ende das Preisgeld seines Platzes oben.
 *
 * Kein harter Deckel: alles ist ein Verhaeltnis (Chris, 20.12.). Dieselben Funktionen rechnen unsere Ligen und die Auslandsligen (Geldkraft des Kontinents).
 */

export const LIGAGELD = {
  /**
   * C je Klub (Mittel BEIDER Ligen) bei Weltfaktor 1 und Geldkraft 1. Eichung: der heutige Sponsor-Topf liegt im 40-Klub-Spiel bei rund 54 C je Klub und Faktor 1
   * (Abbild 20.12.: Topf 2339 C bei Faktor 1,08); zwei Drittel davon sind Ligageld, ein Drittel bleibt als "eigener" Sponsor-Topf (Konzept 20.12., Abschnitt 3 und 15.9:
   * "zwei Drittel Ligageld, ein Drittel eigenes Geld, kein zusaetzliches Geld im Spiel").
   */
  summeJeKlub: 36,
  /** Anteil des Sponsor-Topfs, der als "eigener" Topf (Vertraege, Farb-Partner, Ziel) bleibt; der Rest ist Ligageld. */
  eigenAnteil: 1 / 3,
  /** Liga 2 bekommt diesen Anteil von Liga 1 (Chris 20.12.: "mach 2:1"). */
  liga2Anteil: 0.5,
  /** Anteil der Liga-Mitte, der als gleicher Sockel fliesst; der Rest ist Preisgeld nach Platz (Chris 20.12.: Sockel 50 %, Platz 1 = 3 x Platz 20). */
  sockelAnteil: 0.5,
} as const;

/** Geldkraft unserer Liga (Bezug der Auslands-Geldkraft). */
export const LIGAGELD_GELDKRAFT_UNSERE_LIGA = 1;

export type LigageldLiga = 1 | 2;

/** Gewicht des Preisgelds fuer einen Platz: linear von 2 (Platz 1) ueber 1 (Mitte) bis 0 (letzter Platz), Mittel 1. Bei einer Liga mit einem Klub 1. */
export function preisgeldGewicht(platz: number, ligaGroesse: number): number {
  if (!(ligaGroesse > 1)) return 1;
  const p = Math.min(ligaGroesse, Math.max(1, Number.isFinite(platz) ? platz : (ligaGroesse + 1) / 2));
  return 1 + ((ligaGroesse + 1) / 2 - p) / ((ligaGroesse - 1) / 2);
}

/**
 * Das Ligageld-Mittel (C je Klub und Saison) einer Liga: `summeJeKlub` x Klubzahl, verteilt so, dass Liga 2 `liga2Anteil` (sonst die Haelfte) von Liga 1 je Klub bekommt (die Summe bleibt), mal Weltfaktor mal
 * Geldkraft. `n1` und `n2` sind die Klubzahlen der beiden Ligen DESSELBEN Geldraums (unsere Welt: 20/20; ein Auslands-Kontinent: seine zwei Ligen).
 */
export function ligageldMitte(input: { liga: LigageldLiga; n1: number; n2: number; faktor: number; geldkraft?: number; liga2Anteil?: number }): number {
  const n1 = Math.max(0, input.n1);
  const n2 = Math.max(0, input.n2);
  const anteil = input.liga2Anteil ?? LIGAGELD.liga2Anteil;
  const nenner = n1 + anteil * n2;
  if (!(nenner > 0)) return 0;
  const faktor = Number.isFinite(input.faktor) && input.faktor > 0 ? input.faktor : 1;
  const kraft = Number.isFinite(input.geldkraft) && (input.geldkraft as number) > 0 ? (input.geldkraft as number) : LIGAGELD_GELDKRAFT_UNSERE_LIGA;
  const liga1 = (LIGAGELD.summeJeKlub * (n1 + n2)) / nenner;
  return liga1 * (input.liga === 2 ? anteil : 1) * faktor * kraft;
}

/** Der Sockel je Klub und Saison (gleich fuer alle Klubs der Liga), auf 0,1 gerundet. */
export function ligageldSockel(mitte: number): number {
  return Math.round(mitte * LIGAGELD.sockelAnteil * 10) / 10;
}

/** Das Preisgeld eines Platzes (am Saisonende), auf 0,1 gerundet. Die Summe ueber eine Liga ist (bis auf Rundung) `(1 - sockelAnteil) x mitte x Klubzahl`. */
export function ligageldPreisgeld(mitte: number, platz: number, ligaGroesse: number): number {
  return Math.round((1 - LIGAGELD.sockelAnteil) * mitte * preisgeldGewicht(platz, ligaGroesse) * 10) / 10;
}

/** Alles zusammen fuer einen Platz (Sockel + Preisgeld), zum Vergleichen von Platz 1 und Platz 20. */
export function ligageldGesamt(mitte: number, platz: number, ligaGroesse: number): number {
  return Math.round((ligageldSockel(mitte) + ligageldPreisgeld(mitte, platz, ligaGroesse)) * 10) / 10;
}

// ── Mehrjahreswertung (Stempelwert `wertung`, Chris 21.12.: „Bundesliga pur“) ────────────────────────────────────────────

/**
 * Gewichte der Saisons in der Wertung, JUENGSTE ZUERST (Bundesliga: Fuenfjahreswertung; die genaue Gewichtung ist nicht offiziell bestaetigt, gerechnet wird mit 5:4:3:2:1).
 * Die Stelle im Feld ist das Alter der Saison (0 = letzte abgeschlossene Saison); fehlt eine Saison, wird sie ausgelassen und die uebrigen zaehlen mit ihrem Gewicht.
 */
export const LIGAGELD_WERTUNG_GEWICHTE: readonly number[] = [5, 4, 3, 2, 1];

/** Stempel `tvLeistung` (30.12.): die laufende Saison (Stelle 0) zaehlt mit 10, also so viel wie die vier Vorjahre zusammen. */
export const LIGAGELD_WERTUNG_GEWICHTE_LEISTUNG: readonly number[] = [10, 4, 3, 2, 1];

/**
 * Gesamtplatz ueber beide Ligen: Liga 1 Platz p zaehlt p, Liga 2 Platz p zaehlt (Groesse der Liga 1) + p (Chris 21.12.: „ein Platz in Liga 2 zaehlt als 20 plus Platz“).
 * Ein ungueltiger Platz (null, NaN, kleiner 1) ergibt `null` (Saison wird ausgelassen).
 */
export function ligageldGesamtPlatz(liga: number, platz: number | null | undefined, ligaGroesse1: number): number | null {
  if (typeof platz !== "number" || !Number.isFinite(platz) || platz < 1) return null;
  const stufe = Number.isFinite(liga) && liga >= 1 ? Math.trunc(liga) : 1;
  return (stufe - 1) * Math.max(0, ligaGroesse1) + platz;
}

/**
 * Die Wertungszahl eines Klubs: gewichteter Mittelwert seiner Gesamtplaetze, juengste Saison zuerst (`null`/`undefined` = Saison ausgelassen). Kleiner ist besser.
 * `null` ohne eine einzige Saison.
 */
export function ligageldWertungsZahl(gesamtplaetze: ReadonlyArray<number | null | undefined>, gewichte: readonly number[] = LIGAGELD_WERTUNG_GEWICHTE): number | null {
  let summe = 0;
  let gewicht = 0;
  for (let alter = 0; alter < gewichte.length && alter < gesamtplaetze.length; alter += 1) {
    const p = gesamtplaetze[alter];
    if (typeof p !== "number" || !Number.isFinite(p)) continue;
    const g = gewichte[alter]!;
    summe += g * p;
    gewicht += g;
  }
  return gewicht > 0 ? summe / gewicht : null;
}

/**
 * Der Rang je Klub INNERHALB EINER LIGA (der Liga, in der der Klub die kommende Saison spielt) aus den Wertungszahlen. 1 = bester. Gleiche Zahlen teilen sich den Mittelwert ihrer
 * Plaetze, ein Klub ohne Wertung (neu im Spiel, noch keine Saison) wird wie der Durchschnitt der Gewerteten behandelt; ohne Gewertete stehen alle auf der Ligamitte
 * (erste Saison eines neuen Spiels: alle bekommen die Mitte). Die Summe der Raenge ist immer n(n+1)/2, damit die Summe des Ligagelds der Liga gleich bleibt.
 */
export function ligageldWertungsRaenge(zahlen: ReadonlyMap<string, number | null | undefined>): Map<string, number> {
  const ids = [...zahlen.keys()];
  const gewertet = ids.map((id) => zahlen.get(id)).filter((z): z is number => typeof z === "number" && Number.isFinite(z));
  const mittel = gewertet.length > 0 ? gewertet.reduce((a, b) => a + b, 0) / gewertet.length : 0;
  const wert = new Map(ids.map((id) => {
    const z = zahlen.get(id);
    return [id, typeof z === "number" && Number.isFinite(z) ? z : mittel] as const;
  }));
  const geordnet = [...ids].sort((a, b) => wert.get(a)! - wert.get(b)! || (a < b ? -1 : 1));
  const raenge = new Map<string, number>();
  let i = 0;
  while (i < geordnet.length) {
    let j = i;
    while (j + 1 < geordnet.length && Math.abs(wert.get(geordnet[j + 1]!)! - wert.get(geordnet[i]!)!) < 1e-9) j += 1;
    const mittelRang = (i + 1 + (j + 1)) / 2;
    for (let k = i; k <= j; k += 1) raenge.set(geordnet[k]!, mittelRang);
    i = j + 1;
  }
  return raenge;
}
