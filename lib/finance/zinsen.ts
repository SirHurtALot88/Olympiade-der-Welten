/**
 * ZINSEN, rein (Stempel `zinsen`, Doku `docs/regeln/zinsen.md`). Chris 27.12.: „Guthaben hat eine Spanne … zwischen 1 und 6-7 %. Und auf der anderen Seite hast
 * du bei den Krediten im Dispo sowas wie 20-60 %, was gebunden ist an den normalen Kreditsatz, sodass das das Doppelte ist. Und der normale Kreditsatz startet
 * ja bei 20 %, kann aber auf 10 runtergehen, kann aber auf 30 hochgehen.“
 *
 * Ein LEITZINS (normaler Kredit) folgt der Wirtschaft mit Verzoegerung; Dispo und Guthabenzins haengen an ihm. Den Stand aus dem Spielstand liest
 * `zinsen-stand.ts`; hier stehen nur die Zahlen.
 */
export const ZINSEN = {
  /** Leitzins der ersten Saison und bei Wirtschaftsfaktor 1,00. */
  leitzinsStart: 0.2, // @stellschraube wirtschaft.leitzins
  leitzinsMin: 0.1,
  leitzinsMax: 0.3,
  /** So viel Leitzins je 1,0 Abweichung des Wirtschaftsfaktors von 1 (Faktor 0,70 ergibt 10 %, 1,30 ergibt 30 %). */
  leitzinsJeFaktor: 1 / 3, // @stellschraube wirtschaft.zinskopplung
  /** Anteil des Weges zum Ziel, den der Leitzins je Saisonwechsel geht. */
  nachlauf: 0.5, // @stellschraube wirtschaft.zinsnachlauf
  /** Dispo (Strafzins aufs Minus) = Leitzins mal so viel. */
  dispoVielfaches: 2, // @stellschraube wirtschaft.strafzins
  /** Guthabenzins bei Leitzins-Minimum und -Maximum, dazwischen gerade. */
  guthabenBeiMin: 0.01, // @stellschraube wirtschaft.guthabenzins
  guthabenBeiMax: 0.06,
  /** So viel Kasse (C) bleibt ohne Guthabenzins. */
  freibetrag: 20, // @stellschraube wirtschaft.zinsfreibetrag
  /**
   * Chris 27.12.: ein Geber muss spuerbar mehr verdienen als beim Liegenlassen, denn verliehenes Geld ist gebunden. Ein Klub-Kredit liegt mindestens so weit
   * ueber dem Guthabenzins, je weitere Laufzeit-Saison noch etwas hoeher; Nachlaesse zusammen hoechstens so viel vom Banksatz. Verbuendete (Beziehung 5)
   * duerfen bis zum halben Banksatz runtergehen, „wenn es die aktuelle Lage hergibt“ (Chris 27.12.): nur soweit dem Geber danach seine Reserve bleibt.
   */
  klubKreditUeberGuthaben: 0.03, // @stellschraube wirtschaft.klubzinsboden
  klubKreditJeWeitereSaison: 0.01,
  klubNachlassMax: 0.25, // @stellschraube wirtschaft.klubzinsnachlass
  klubNachlassBuendnisMax: 0.5, // @stellschraube wirtschaft.klubzinsbuendnis
} as const;

/**
 * KLUB_GELDPLAN (29.12.), Chris: „dann passen wir die an und halbieren die […] unser Standardsatz zu 10 und in Einzelfaellen geht es dann hoch, auch auf 13 und in
 * den besten Faellen koennen wir auch mal 7 oder 8 machen.“ Leitzins um 10 % (Wirtschaft 8 bis 12), Bank je Klub 7 bis 13 %, Dispo doppelt, hoechstens 20 %.
 */
export const ZINSEN_GELDPLAN = {
  leitzinsStart: 0.1, // @stellschraube
  leitzinsMin: 0.08,
  leitzinsMax: 0.12,
  leitzinsJeFaktor: 1 / 6,
  bankMin: 0.07, // @stellschraube
  bankMax: 0.13,
  dispoMax: 0.2,
  guthabenBeiMin: 0.005,
  guthabenBeiMax: 0.03,
} as const;

export type ZinsSaetze = { leitzins: number; dispo: number; guthaben: number };

const r4 = (w: number) => Math.round(w * 10000) / 10000;
type LeitzinsBereich = { leitzinsStart: number; leitzinsMin: number; leitzinsMax: number; leitzinsJeFaktor: number; guthabenBeiMin: number; guthabenBeiMax: number; dispoMax?: number };
const bereich = (halbiert: boolean): LeitzinsBereich => (halbiert ? ZINSEN_GELDPLAN : ZINSEN);
const klemme = (w: number, b: LeitzinsBereich) => Math.min(b.leitzinsMax, Math.max(b.leitzinsMin, w));

/** Wohin der Leitzins bei diesem Wirtschaftsfaktor strebt. */
export function leitzinsZiel(faktor: number, halbiert = false): number {
  const f = Number.isFinite(faktor) && faktor > 0 ? faktor : 1;
  const b = bereich(halbiert);
  return r4(klemme(b.leitzinsStart + (f - 1) * b.leitzinsJeFaktor, b));
}

/** Leitzins der neuen Saison: nur ein Teil des Weges vom alten Satz zum Ziel der beendeten Saison. */
export function naechsterLeitzins(alt: number, faktorBeendeteSaison: number, halbiert = false): number {
  return r4(klemme(alt + (leitzinsZiel(faktorBeendeteSaison, halbiert) - alt) * ZINSEN.nachlauf, bereich(halbiert)));
}

export function zinsSaetze(leitzins: number, halbiert = false): ZinsSaetze {
  const b = bereich(halbiert);
  const satz = klemme(leitzins, b);
  const spanne = (satz - b.leitzinsMin) / (b.leitzinsMax - b.leitzinsMin);
  return {
    leitzins: r4(satz),
    dispo: r4(Math.min(satz * ZINSEN.dispoVielfaches, b.dispoMax ?? Number.POSITIVE_INFINITY)),
    guthaben: r4(b.guthabenBeiMin + spanne * (b.guthabenBeiMax - b.guthabenBeiMin)),
  };
}

/** Zins eines Spieltags auf diesen Kassenstand, ungerundet und mit Vorzeichen: Minus kostet (< 0), grosse Kasse bringt (> 0). */
export function zinsJeSpieltag(kasse: number, spieltage: number, saetze: ZinsSaetze): number {
  if (!(spieltage > 0) || !Number.isFinite(kasse)) return 0;
  if (kasse < 0) return (kasse * saetze.dispo) / spieltage;
  return (Math.max(0, kasse - ZINSEN.freibetrag) * saetze.guthaben) / spieltage;
}

/** „3,5 %“ / „40 %“ fuer Texte. */
export function zinsProzent(satz: number): string {
  return `${String(Math.round(satz * 1000) / 10).replace(".", ",")} %`;
}
