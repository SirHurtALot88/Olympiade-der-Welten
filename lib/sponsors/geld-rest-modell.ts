/**
 * GELD_REST: REINE RECHENSCHICHT (24.12., Doku `docs/regeln/geld-rest.md`). Kein GameState, kein IO, kein Zufall.
 *
 *     Soll-Einnahmen beider Ligen = Kosten + (Faktor − 1) x Kassensumme
 *     Soll Liga 1 = Soll x (1,75 x n1) / (1,75 x n1 + n2), Liga 2 = der Rest            (je Klub 1,75 zu 1)
 *     Rest je Liga = Soll der Liga − eigene Plan-Einnahmen der Liga + Verrechnung
 *
 * Den Rest zahlen TV-Geld und feste Sponsoren, beide im selben Verhaeltnis zu ihrem heutigen Betrag. Der Weltfaktor steckt damit IM Rest (TV und fester Sponsor werden
 * nicht noch einmal mit ihm multipliziert). Kein Deckel: ein Rest unter 0 wird auf 0 gesetzt (mehr eigene Einnahmen als Soll), sonst gilt die Formel.
 */

export const GELD_REST = {
  /** Einnahmen je Klub: Liga 1 zu Liga 2 (Chris 24.12.: „1,75 : 1 ist feste Praemisse“), auf ALLE Einnahmen. */
  schere: 1.75, // @stellschraube wirtschaft.geldschere
  /** Erwartete Quote der Sponsorboni (gemessen: Liga 1 63 %, Liga 2 50 %; der Sponsoren-Umbau stellt beide auf 60 %). */
  bonusQuote: { 1: 0.63, 2: 0.5 } as Record<1 | 2, number>, // @stellschraube wirtschaft.bonusquote
  /**
   * Erwartete Vorstandspraemien je Klub in C (24.12.). Gemessen an drei abgerechneten Saisons: Liga 1 8,9 / 10,85 / 10,95, Liga 2 10,3 / 10,35 / 8,15.
   * Vorher: 6,5 mal Quote (rund 5 C), weil am Stichtag keine Ziele mit Betrag da sind; die Praemien selbst bleiben unveraendert.
   */
  vorstandPraemieJeTeam: { 1: 10, 2: 9.5 } as Record<1 | 2, number>, // @stellschraube wirtschaft.vorstandpraemie
  /**
   * Ab Saison 2 (Stempel `geldPlanKosten`, Chris 24.12.): gemessen kamen 267, 284, 262 und 262 C statt 390 (5-Saisons-Lauf 24.12., Liga 1 im Schnitt 6,9, Liga 2 6,5 je Klub).
   * In Saison 1 wurden 408 C gezahlt, dort bleibt der Wert oben.
   */
  vorstandPraemieFolgeJeTeam: { 1: 7, 2: 6.5 } as Record<1 | 2, number>,
  /** Sponsorentermine: die Planung der Topf-Regel rechnet mit 50 %, gemessen kamen 4,5 statt 48 C an (Lauf 22.12.). Anteil am Planwert. */
  termineAnteil: 0.1,
  /** Kosten je Klub (Gehalt und Unterhalt), solange es vor dem Startdraft noch keine Kader gibt (Stand Oly 0.5 S-C nach dem Draft: 1551 und 852 C auf je 20 Klubs). */
  richtwertKostenJeTeam: { 1: 77, 2: 43 } as Record<1 | 2, number>,
  /**
   * Kasse je Klub NACH dem Startdraft, fuer die Zeit davor und waehrenddessen: die Startkasse wird im Draft fast ganz ausgegeben, mit ihr zu rechnen drueckte das Soll unter Faktor 1
   * auf 0 (kein Sponsor, kein TV-Geld). Stand Oly 0.5 S-C nach dem Draft: 757 und 830 C auf je 20 Klubs.
   */
  richtwertKasseJeTeam: { 1: 38, 2: 42 } as Record<1 | 2, number>,
  /** Marketing-Geld je Klub mit vollem Kader (Planwert vor dem Weltfaktor): es haengt an den Spielern und ist vor dem Draft fast leer. Stand Oly 0.5 S-C: 217 und 143 C auf je 20 Klubs. */
  richtwertMarketingJeTeam: { 1: 11, 2: 7.2 } as Record<1 | 2, number>,
  /** Unter so vielen Spielern je Klub im Schnitt ist noch nicht gedraftet (ein neues Spiel hat schon einzelne fest vergebene Spieler): dann gelten die Richtwerte. */
  kaderAbDraftJeTeam: 4,
  /** Ein Kader unter dieser Zahl zaehlt jeden fehlenden Platz mit dem Schnittgehalt seiner Liga (sonst zahlt die Regel direkt nach dem Draft zu wenig). */
  mindestKader: 12,
  /** Gehaltsbremse: von einer Gehaltserhoehung zaehlt nur (1 − Bremse) in die Kosten. 0 = aus (Stand 24.12.). */
  gehaltsBremse: 0, // @stellschraube wirtschaft.gehaltsbremse
  /** LEICHTES WACHSTUM (Stempel `lohnWachstum`, Chris 24.12.): die Lohnhoehe NEUER Vertraege je Saison. */
  lohnWachstumJeSaison: 0.015, // @stellschraube wirtschaft.lohnwachstum
  /** Anteil der Grundlinie (Kosten der ersten Regel-Saison, mit `lohnWachstumJeSaison` fortgeschrieben) an den anerkannten Kosten: Sicherung nach unten. */
  grundlinieAnteil: 0.25, // @stellschraube wirtschaft.grundlinie
  /** Anteil der Vertraege, die je Saison neu laufen (Rechenmodell der zweiten Meinung); nur fuer das Nachziehen der Auslands-Einnahmen. */
  vertragsWechselJeSaison: 0.36,
} as const;

/** Lohnhoehe neuer Vertraege nach `stufen` Saisons. */
export function lohnWachstumFaktor(stufen: number): number {
  const n = Number.isFinite(stufen) ? Math.max(0, Math.floor(stufen)) : 0;
  return (1 + GELD_REST.lohnWachstumJeSaison) ** n;
}

/**
 * AUSLAND: Faktor auf die festen Einnahmen (TV und Sponsoren) nach `stufen` Saisons. Spiegelt unsere Liga: drei Viertel folgen den ECHTEN Gehaeltern (die dem
 * Lohnwachstum nachlaufen, weil je Saison nur ein Teil der Vertraege neu laeuft), ein Viertel der Grundlinie, die sofort waechst.
 */
export function lohnWachstumEinnahmenFaktor(stufen: number): number {
  const n = Number.isFinite(stufen) ? Math.max(0, Math.floor(stufen)) : 0;
  let gehaelter = 1;
  for (let i = 1; i <= n; i++) gehaelter += GELD_REST.vertragsWechselJeSaison * (lohnWachstumFaktor(i) - gehaelter);
  return (1 - GELD_REST.grundlinieAnteil) * gehaelter + GELD_REST.grundlinieAnteil * lohnWachstumFaktor(n);
}

export type GeldRestLiga = 1 | 2;
export type JeLiga = Record<GeldRestLiga, number>;

export type GeldRestEingabe = {
  /** Weltwirtschafts-Faktor der Saison (ungedaempft, wie beim TV-Geld). */
  faktor: number;
  liga: Record<GeldRestLiga, { klubs: number; kosten: number; kassen: number; planEigen: number; tvAlt: number; festAlt: number }>;
  verrechnung?: JeLiga;
  /** Fuer die Gehaltsbremse: die anerkannten Kosten beider Ligen der Vorsaison. */
  kostenVorher?: number | null;
  bremse?: number;
  /** Liga 1 zu Liga 2 je Klub; fehlt = `GELD_REST.schere`. */
  schere?: number;
  /** Leichtes Wachstum: die heute fortgeschriebene Grundlinie (Kosten der ersten Regel-Saison mal Wachstum). Fehlt = nur die echten Kosten. */
  grundlinie?: number | null;
  /** Stempel `geldPlanKosten`: Zinsen, Wartung, Ereignisse und Behandlung der Vorsaison; kommt ganz zum Soll (nicht in Grundlinie oder Bremse). */
  nebenkosten?: number;
  /** Stempel `geldLuecken`: um so viel blieben die Vorstandsziele der Vorsaison unter dem Plan (negativ: darueber); kommt wie die Nebenkosten ins Soll. */
  vorstandAusgleich?: number;
};

export type GeldRestErgebnis = {
  faktor: number;
  kosten: number;
  kostenAnerkannt: number;
  /** Nur gesetzt, wenn Nebenkosten im Soll stecken (Stempel `geldPlanKosten`). */
  nebenkosten?: number;
  /** Nur gesetzt, wenn ein Vorstandsziele-Ausgleich im Soll steckt (Stempel `geldLuecken`). */
  vorstandAusgleich?: number;
  kassen: number;
  schere: number;
  planEigen: JeLiga;
  sollJeLiga: JeLiga;
  restJeLiga: JeLiga;
  tvJeLiga: JeLiga;
  festJeLiga: JeLiga;
  verrechnung: JeLiga;
};

const r1 = (w: number): number => Math.round(w * 10) / 10 + 0;
const zahl = (w: number): number => (Number.isFinite(w) ? w : 0);

export function berechneGeldRest(e: GeldRestEingabe): GeldRestErgebnis {
  const l1 = e.liga[1];
  const l2 = e.liga[2];
  const kosten = zahl(l1.kosten) + zahl(l2.kosten);
  const kassen = zahl(l1.kassen) + zahl(l2.kassen);
  const bremse = Math.min(1, Math.max(0, e.bremse ?? GELD_REST.gehaltsBremse));
  const vorher = e.kostenVorher;
  const gebremst = vorher != null && Number.isFinite(vorher) && kosten > vorher ? vorher + (1 - bremse) * (kosten - vorher) : kosten;
  const linie = e.grundlinie;
  const kostenAnerkannt =
    linie != null && Number.isFinite(linie) && linie > 0 ? (1 - GELD_REST.grundlinieAnteil) * gebremst + GELD_REST.grundlinieAnteil * linie : gebremst;
  const faktor = Number.isFinite(e.faktor) && e.faktor > 0 ? e.faktor : 1;
  const nebenkosten = zahl(e.nebenkosten ?? 0);
  const vorstandAusgleich = zahl(e.vorstandAusgleich ?? 0);
  const soll = Math.max(0, kostenAnerkannt + nebenkosten + vorstandAusgleich + (faktor - 1) * kassen);
  const schere = e.schere ?? GELD_REST.schere;
  const w1 = schere * Math.max(0, l1.klubs);
  const w2 = Math.max(0, l2.klubs);
  const gewicht = w1 + w2;
  const sollJeLiga: JeLiga = gewicht > 0 ? { 1: (soll * w1) / gewicht, 2: (soll * w2) / gewicht } : { 1: 0, 2: 0 };
  const verrechnung: JeLiga = { 1: zahl(e.verrechnung?.[1] ?? 0), 2: zahl(e.verrechnung?.[2] ?? 0) };
  const rest = {} as JeLiga;
  const tv = {} as JeLiga;
  const fest = {} as JeLiga;
  for (const liga of [1, 2] as const) {
    const l = e.liga[liga];
    rest[liga] = l.klubs > 0 ? r1(Math.max(0, sollJeLiga[liga] - zahl(l.planEigen) + verrechnung[liga])) : 0;
    const summe = Math.max(0, zahl(l.tvAlt)) + Math.max(0, zahl(l.festAlt));
    // Ohne heutigen Bezug (kein Klub, kein TV-Geld) zwei Drittel TV, ein Drittel Sponsor (die Eichung des Ligagelds).
    const tvAnteil = summe > 0 ? Math.max(0, zahl(l.tvAlt)) / summe : 2 / 3;
    tv[liga] = r1(rest[liga] * tvAnteil);
    fest[liga] = r1(rest[liga] - tv[liga]);
  }
  return {
    faktor,
    kosten: r1(kosten),
    kostenAnerkannt: r1(kostenAnerkannt),
    ...(nebenkosten !== 0 ? { nebenkosten: r1(nebenkosten) } : {}),
    ...(vorstandAusgleich !== 0 ? { vorstandAusgleich: r1(vorstandAusgleich) } : {}),
    kassen: r1(kassen),
    schere,
    planEigen: { 1: r1(zahl(l1.planEigen)), 2: r1(zahl(l2.planEigen)) },
    sollJeLiga: { 1: r1(sollJeLiga[1]), 2: r1(sollJeLiga[2]) },
    restJeLiga: rest,
    tvJeLiga: tv,
    festJeLiga: fest,
    verrechnung,
  };
}

/** Kosten eines Klubs inklusive der fehlenden Plaetze bis `mindestKader`, bewertet mit dem Schnittgehalt je Spieler seiner Liga. */
export function kostenMitFehlendenPlaetzen(input: { gehalt: number; unterhalt: number; kader: number; schnittGehaltLiga: number; mindestKader?: number }): number {
  const min = input.mindestKader ?? GELD_REST.mindestKader;
  const fehlt = Math.max(0, min - Math.max(0, input.kader));
  return zahl(input.gehalt) + zahl(input.unterhalt) + fehlt * Math.max(0, zahl(input.schnittGehaltLiga));
}
