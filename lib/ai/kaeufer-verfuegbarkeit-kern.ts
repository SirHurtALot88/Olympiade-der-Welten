/**
 * VERFÜGBARKEIT, ERSATZ-DECKEL, GELEGENHEITSKAUF UND ABGABEDRUCK, REINER KERN (Scheibe KB1b, 19.12.). Ohne Spielstand und ohne IO,
 * damit Tests und Probe dieselben Zahlen rechnen. Konzept `gesamtkonzept.md` Abschnitt 8c „Verfügbarkeit und Ersatz“, Regel
 * `docs/regeln/kaeufer-gebot.md` (Teil KB1b). Alle Zahlen sind Startwerte, nicht gemessen.
 *
 *   zu haben        gelistet (oder KI mit Abgabedruck über 0,5, die ihn im Lauf selbst listet): Richtpreis × (1 − Abschlag),
 *                   Abschlag = 0 ohne Druck, mit Druck A: 0,40 × A + 0,10 × min(1, 4 A), höchstens 0,50; Boden 0,25 × MW.
 *   nur mit Aufpreis nicht gelistet: Richtpreis × (1 + 0,20 + 0,20 × Bedeutung), Bedeutung 0 bis 1 aus Stamm und Kaderbelastung.
 *   nicht zu haben  KI-Verkäufer würde unter den Mindestkader fallen oder der Spieler ist unverzichtbar: kein Gebot.
 *   Ersatz-Deckel   ZB = min(N, Preis(Alternative mit Nutzen ≥ 80 % von N) + 0,5 × (N − N(Alternative))).
 *   Gelegenheit     gelisteter Spieler unter 80 % seines normalen Richtpreises: die Schwelle „lieber nichts tun“ sinkt um 15 %,
 *                   höchstens ein Gelegenheitskauf je Team und Saison.
 */

/** Aufpreis für nicht gelistete Spieler: 20 % bis 40 % je nach Bedeutung für sein Team. */
export const KV_AUFPREIS_MIN = 0.2;
export const KV_AUFPREIS_MAX = 0.4;
/** Abschlag für gelistete Spieler mit Abgabedruck: höchstens 50 %. */
export const KV_ABSCHLAG_MAX = 0.5;
/** Ab diesem Abgabedruck setzt eine KI den Spieler im Lauf selbst auf die Transferliste. */
export const KV_AUTO_LISTE_AB = 0.5;
/** Boden des Richtpreises bei Abgabedruck, Anteil am Marktwert (heute 0,5 bei zwei und mehr Saisons Rest). */
export const KV_BODEN_ABGABEDRUCK = 0.25;
/** Ein Spieler ist „nicht zu haben“, wenn er an der Spitze (Platz 1 oder 2) in mindestens so vielen Disziplinen der Einzige auf seinem Niveau ist. */
export const KV_EINZIGER_MIN_DISZIPLINEN = 2;
/** Gehälter über diesem Vielfachen der Kasse gelten als hohe Gehaltslast (Abgabedruck 0,8). */
export const KV_GEHALT_LAST_MULT = 2;
/** Eine Alternative zählt, wenn ihr Nutzen mindestens so groß ist wie dieser Anteil des gewünschten. */
export const KV_ERSATZ_NUTZEN_ANTEIL = 0.8;
/** Anteil des Nutzen-Mehrwerts, den der Käufer über den Preis der Alternative hinaus zahlt. */
export const KV_ERSATZ_FAKTOR = 0.5;
/** Gelegenheitskauf: Preis unter diesem Anteil des normalen Richtpreises, Schwelle sinkt um diesen Anteil. */
export const KV_GELEGENHEIT_PREIS_ANTEIL = 0.8;
export const KV_GELEGENHEIT_SCHWELLE_SENKUNG = 0.15;
/** Höchstens so viele der besten Ziele eines Teams dienen als Alternativen (Rechenlast). */
export const KV_MAX_ALTERNATIVEN = 30;
/** Obergrenze der freien Nutzenwert-Suche N, als Vielfaches des Marktwerts (nur die Suche, nie ein Gebot). */
export const KV_N_OBERGRENZE_MW = 4;

export type KvStatus = "zu-haben" | "aufpreis" | "nicht-zu-haben";

function klemme(wert: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, wert));
}

function runde2(wert: number): number {
  return Math.round(wert * 100) / 100;
}

/** Aufpreis (Anteil) für einen nicht gelisteten Spieler aus seiner Bedeutung 0 bis 1. */
export function kvAufpreis(bedeutung: number): number {
  return KV_AUFPREIS_MIN + (KV_AUFPREIS_MAX - KV_AUFPREIS_MIN) * klemme(bedeutung, 0, 1);
}

/** Abschlag (Anteil) bei Abgabedruck A (0 bis 1): stetig, 0 ohne Druck, 0,50 bei A = 1. */
export function kvAbgabeAbschlag(abgabedruck: number): number {
  const a = klemme(abgabedruck, 0, 1);
  if (a <= 0) return 0;
  return Math.min(KV_ABSCHLAG_MAX, 0.4 * a + 0.1 * Math.min(1, 4 * a));
}

export type KvPreisEingabe = {
  richtpreis: number;
  marktwert: number;
  /** Gelistet, oder von einer KI mit Abgabedruck über der Schwelle im Lauf selbst gelistet. */
  zuHaben: boolean;
  abgabedruck: number;
  bedeutung: number;
};

export type KvPreis = {
  preis: number;
  /** Faktor auf den normalen Richtpreis (unter 1 Abschlag, über 1 Aufpreis). */
  faktor: number;
};

/** Der Richtpreis nach Verfügbarkeit. „Nicht zu haben“ wird vorher ausgeschlossen. */
export function kvVerfuegbarkeitPreis(e: KvPreisEingabe): KvPreis {
  const rp = Math.max(0, e.richtpreis);
  if (!(rp > 0)) return { preis: 0, faktor: 1 };
  if (e.zuHaben) {
    const abschlag = kvAbgabeAbschlag(e.abgabedruck);
    if (abschlag <= 0) return { preis: runde2(rp), faktor: 1 };
    const boden = KV_BODEN_ABGABEDRUCK * Math.max(0, e.marktwert);
    const preis = Math.min(rp, Math.max(boden, rp * (1 - abschlag)));
    return { preis: runde2(preis), faktor: Math.round((preis / rp) * 1000) / 1000 };
  }
  const aufpreis = kvAufpreis(e.bedeutung);
  return { preis: runde2(rp * (1 + aufpreis)), faktor: Math.round((1 + aufpreis) * 1000) / 1000 };
}

/**
 * Bedeutung eines Spielers für sein Team, 0 bis 1: größer aus „wie oft gehört er zu den besten 6“ (Stamm, ab 10 Disziplinen voll) und
 * der Mehrbelastung der Übrigen, wenn er geht (`kaderBelastung`-Kurve: (Bedarf / Kader)², hier der Zuwachs bei einem Abgang, ab 0,3 voll).
 */
export function kvBedeutung(stamm: number, kader: number, bedarf = 8): number {
  const stammTeil = klemme(stamm / 10, 0, 1);
  const belastung = (b: number, k: number) => (b / Math.max(0.5, k)) ** 2;
  const tiefe = klemme((belastung(bedarf, kader - 1) - belastung(bedarf, kader)) / 0.3, 0, 1);
  return Math.max(stammTeil, tiefe);
}

export type KvAbgabeEingabe = {
  /** Wie überzählig: 1 = in keiner Disziplin unter den besten 6, 0,5 = höchstens in zwei, sonst 0 (nie Abgabedruck). */
  ueberzaehlig: number;
  kader: number;
  kaderMax: number;
  /** Jahresgehälter des Teams und seine Kasse (C). */
  gehaltSumme: number;
  kasse: number;
  /** Kasse unter der Rücklage des Teams. */
  rücklage: number;
};

/**
 * Abgabedruck A (0 bis 1) aus dem Verkäufer, nie gewürfelt. Nur Überzählige (Modell N12): ohne Überzähligkeit 0. Der höchste Grund zählt:
 * Überzähligkeit selbst 0,4, Kader am Maximum 0,7 und darüber 1,0, Gehälter über dem Doppelten der Kasse 0,8, Kasse unter der Rücklage 1,0.
 */
export function kvAbgabedruck(e: KvAbgabeEingabe): number {
  if (!(e.ueberzaehlig > 0)) return 0;
  const kaderGrund = e.kader > e.kaderMax ? 1 : e.kader >= e.kaderMax ? 0.7 : 0;
  const gehaltGrund = e.gehaltSumme > KV_GEHALT_LAST_MULT * e.kasse ? 0.8 : 0;
  const kasseGrund = e.kasse < e.rücklage ? 1 : 0;
  const hoechster = Math.max(0.4, kaderGrund, gehaltGrund, kasseGrund);
  return klemme(e.ueberzaehlig * hoechster, 0, 1);
}

export type KvAlternative = {
  /** Freier Nutzenwert N der Alternative (C). */
  n: number;
  /** Preis, zu dem sie zu haben ist (Richtpreis nach Verfügbarkeit). */
  preis: number;
};

/**
 * Ersatz-Deckel auf die Zahlungsbereitschaft: der kleinste Wert aus allen Alternativen, deren Nutzen mindestens 80 % von N erreicht:
 * `Preis(Alt) + 0,5 × (N − N(Alt))`. Ohne passende Alternative gilt N voll (einzigartiger Star). Ist eine Alternative besser als der Wunsch,
 * wird der Mehrwert negativ gerechnet, also bleibt der Deckel unter ihrem Preis.
 */
export function kvErsatzGrenze(n: number, alternativen: readonly KvAlternative[]): { grenze: number; ersatz: KvAlternative | null } {
  let grenze = n;
  let ersatz: KvAlternative | null = null;
  for (const alt of alternativen) {
    if (!(alt.n >= KV_ERSATZ_NUTZEN_ANTEIL * n)) continue;
    const g = alt.preis + KV_ERSATZ_FAKTOR * (n - alt.n);
    if (g < grenze) {
      grenze = g;
      ersatz = alt;
    }
  }
  return { grenze: runde2(grenze), ersatz };
}

/** Senkt die Schwelle „lieber nichts tun“ um 15 % (egal ob sie positiv oder negativ ist, sie wird kleiner). */
export function kvGelegenheitSchwelle(stopp: number): number {
  return stopp - KV_GELEGENHEIT_SCHWELLE_SENKUNG * Math.abs(stopp);
}

/** Ist der Preis ein Gelegenheitspreis (unter 80 % des normalen Richtpreises)? */
export function kvIstGelegenheitsPreis(preis: number, normalerRichtpreis: number): boolean {
  return normalerRichtpreis > 0 && preis < KV_GELEGENHEIT_PREIS_ANTEIL * normalerRichtpreis - 1e-9;
}
