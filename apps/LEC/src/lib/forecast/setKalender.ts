/**
 * Set-Kalender: geplante Display-Einkäufe und ihre Wirkung auf Umsatz, Kosten, Umsatzsteuer und Geld. Reine Funktionen, keine Datenbank.
 */
import { zahllast } from "./model";

export type SetArt = "core" | "sonder" | "premium" | "deckbuild" | "magic" | "pokemon";
export type SetStatus = "bestaetigt" | "erwartet" | "moeglich" | "gekauft";

export interface KalenderSet {
  id: string;
  name: string;
  /** "YYYY-MM", Monat der Bezahlung. */
  monat: string;
  /** "YYYY-MM-DD" */
  datum?: string;
  art: SetArt;
  status: SetStatus;
  displays: number;
  /** Brutto je Display. */
  preis: number;
  quelle?: string;
}

const PRODUKT = "https://www.yugioh-card.com/eu/de/product/";
/** Chris (02.01.2027): Displays kauft er meist etwa eine Woche vor Erscheinen; bei Terminen am Monatsanfang fällt die Zahlung in den Vormonat. */
export const ZAHLUNG_TAGE_VORHER = 7;
/** Monat der Bezahlung ("YYYY-MM") zu einem Erscheinungstag ("YYYY-MM-DD"). */
export function zahlMonat(datum: string, tageVorher = ZAHLUNG_TAGE_VORHER): string {
  const d = new Date(`${datum}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - tageVorher);
  return d.toISOString().slice(0, 7);
}
const set = (id: string, name: string, monat: string, art: SetArt, status: SetStatus, displays: number, preis: number, extra: Pick<KalenderSet, "datum" | "quelle"> = {}): KalenderSet => ({ id, name, monat: extra.datum && status !== "gekauft" ? zahlMonat(extra.datum) : monat, art, status, displays, preis, ...extra });

/** Öffentliche Erscheinungstermine 2027; "erwartet" und "moeglich" sind noch nicht angekündigt. */
export const SET_KALENDER_2027: KalenderSet[] = [
  // Die 4 Displays von Glorious Victors sind bezahlt und stecken im Januar-Ist (Chris 02.01.2027).
  set("glvi", "GLVI Glorious Victors", "2027-01", "deckbuild", "gekauft", 4, 35),
  set("imph", "IMPH Unsterblicher Phönix", "2027-01", "core", "bestaetigt", 4, 55, { datum: "2027-01-28", quelle: `${PRODUKT}immortal-phoenix/` }),
  set("mzmc", "MZMC Maze of Machines", "2027-03", "sonder", "bestaetigt", 4, 55, { datum: "2027-03-18", quelle: `${PRODUKT}maze-of-machines/` }),
  set("pride-and-soul", "Pride and Soul", "2027-04", "core", "bestaetigt", 4, 55, { datum: "2027-04-29", quelle: `${PRODUKT}pride-and-soul/` }),
  set("rc6", "Rarity Collection 6", "2027-04", "sonder", "moeglich", 0, 55),
  set("battles-of-legend", "Battles of Legend", "2027-06", "sonder", "erwartet", 4, 55),
  set("core-sommer", "Core-Set Sommer", "2027-07", "core", "erwartet", 4, 55),
  set("sonder-herbst", "Sonderset Herbst", "2027-09", "sonder", "erwartet", 4, 55),
  set("core-herbst", "Core-Set Herbst", "2027-10", "core", "erwartet", 4, 55),
  set("premium", "Premium-Set", "2027-11", "premium", "erwartet", 4, 175),
  set("deckbuild-winter", "Deck Build Pack", "2027-12", "deckbuild", "erwartet", 4, 35),
  set("magic", "Magic", "2027-02", "magic", "moeglich", 0, 60),
  set("pokemon", "Pokémon", "2027-02", "pokemon", "moeglich", 0, 60),
];

/**
 * Anteil am Umsatz des ersten Jahres je Monat; Index 0 = Monat des Kaufs, Index 1..12 = die zwölf Monate danach.
 * Kumuliert 20 % bis Monat 3, 55 % bis Monat 6, 100 % bis Monat 12, dazwischen linear.
 */
export const VERKAUFSKURVE: number[] = [0, ...[20 / 3, 35 / 3].flatMap((x) => [x, x, x]), ...Array<number>(6).fill(45 / 6)].map((x) => x / 100);

/**
 * Verkaufskurve für zusätzliche Einzelkarten: Einzelkarten drehen schneller als Displays.
 * Index 0 = Kaufmonat; kumuliert 10 % im Kaufmonat, 45 % bis Monat 1, 70 % bis Monat 3, 100 % bis Monat 12.
 */
export const EINZEL_KURVE: number[] = [10, 35, 13, 12, ...Array<number>(9).fill(30 / 9)].map((x) => x / 100);

/** Umsatz (brutto) in zwölf Monaten je Euro zusätzlichem Einkauf. Premium zählt wie ein Sonderset. */
export const UMSATZ_FAKTOR: Record<SetArt | "einzel", number> = {
  core: 1.0,
  sonder: 0.8,
  premium: 0.8,
  deckbuild: 0.6,
  magic: 0.6,
  pokemon: 0.6,
  // Grenznutzen zusätzlicher Einzelkarten (2,8 ist der Lebenszeit-Schnitt, nicht der Zuwachs).
  einzel: 2.0,
};

/** Standard der Pokémon-/Magic-Displays je Monat in € (Chris: ein Display je Monat bis März). Danach nach Auswertung neu setzen. */
export const PM_STANDARD: Record<string, number> = { "2027-02": 120, "2027-03": 120 };

export interface KalenderMonat {
  /** Neuer Einkauf des Monats (ohne schon gekaufte Sets). */
  einkauf: number;
  /** Displays kommen vom Händler mit Rechnung: voller Vorsteuerabzug. */
  vorsteuerAnteil: 1;
  /** `imIst` = schon gekauft, steckt im Ist und zählt nicht zum Einkauf. */
  sets: (KalenderSet & { imIst: boolean })[];
}

export interface KalenderOpts {
  /** Displays je Set-Id, geht vor `displaysJeSet`. */
  displaysOverride?: Record<string, number>;
  /** Ersetzt die Displays aller Yu-Gi-Oh-Sets außer "gekauft" und "moeglich". */
  displaysJeSet?: number;
}

export function kalenderJeMonat(sets: KalenderSet[], { displaysOverride, displaysJeSet }: KalenderOpts = {}): Record<string, KalenderMonat> {
  const out: Record<string, KalenderMonat> = {};
  for (const s of sets) {
    const pauschal = s.art !== "magic" && s.art !== "pokemon" && s.status !== "gekauft" && s.status !== "moeglich";
    const displays = displaysOverride?.[s.id] ?? (pauschal ? (displaysJeSet ?? s.displays) : s.displays);
    const imIst = s.status === "gekauft";
    const m = (out[s.monat] ??= { einkauf: 0, vorsteuerAnteil: 1, sets: [] });
    m.sets.push({ ...s, displays, imIst });
    if (!imIst) m.einkauf += displays * s.preis;
  }
  return out;
}

export interface ZusatzEingabe {
  /** "YYYY-MM" */
  start: string;
  monate: number;
  einkaufJeMonat: Record<string, number>;
  /** Umsatz im ersten Jahr je Euro Einkauf. */
  faktor: number;
  kurve?: number[];
  /** Gebühren in % vom Umsatz. */
  qZ: number;
  /** Porto und Verpackung in % vom Umsatz. */
  qPV: number;
  /** Anteil des Einkaufs mit Vorsteuer, 0..1. */
  vstAnteil: number;
  /** Differenzbesteuerung für den Einkauf ohne Rechnung. */
  diff: boolean;
  /** Umsatzsteuer ab 2027; false = keine. */
  ust2027?: boolean;
}

export interface ZusatzMonat {
  monat: string;
  dEinkauf: number;
  dUmsatz: number;
  dGebuehren: number;
  dPorto: number;
  dUst: number;
  dGewinn: number;
  /** Aufsummierter Geldfluss seit `start`. */
  dGeld: number;
}

/**
 * Wirkung eines zusätzlichen Einkaufs je Monat: Umsatz = Faltung Einkauf × Faktor × Verkaufskurve. Nur Einkäufe ab `start` zählen.
 * Die Umsatzsteuer ist die Differenz mit/ohne Zusatz; `zahllast` ist linear, deshalb reicht sie auf den Zusatzbeträgen.
 */
export function zusatzWirkung({ start, monate, einkaufJeMonat, faktor, kurve = VERKAUFSKURVE, qZ, qPV, vstAnteil, diff, ust2027 = true }: ZusatzEingabe): ZusatzMonat[] {
  const [y0, m0] = start.split("-").map(Number);
  const keys = Array.from({ length: monate }, (_, i) => {
    const nr = y0 * 12 + m0 - 1 + i;
    return `${Math.floor(nr / 12)}-${String((nr % 12) + 1).padStart(2, "0")}`;
  });
  const einkauf = keys.map((k) => einkaufJeMonat[k] ?? 0);
  const regel = { vstWE: vstAnteil * 100, vstZ: 85, vstR: 40, entnahme: 0, diff: diff ? 1 : 0 };
  let dGeld = 0;
  return keys.map((monat, i) => {
    const dEinkauf = einkauf[i];
    let dUmsatz = 0;
    for (let j = 0; j <= i; j++) dUmsatz += einkauf[j] * faktor * (kurve[i - j] ?? 0);
    const dGebuehren = (dUmsatz * qZ) / 100;
    const dPorto = (dUmsatz * qPV) / 100;
    const dUst = ust2027 && monat >= "2027-01" ? zahllast(dUmsatz, dEinkauf, dGebuehren, dPorto, regel) : 0;
    const dGewinn = dUmsatz - dEinkauf - dGebuehren - dPorto - dUst;
    dGeld += dGewinn;
    return { monat, dEinkauf, dUmsatz, dGebuehren, dPorto, dUst, dGewinn, dGeld };
  });
}

/** Display-Einkauf eines Jahres ohne schon gekaufte Sets. */
export function displayEinkaufJahr(sets: KalenderSet[], jahr: number): number {
  return sets.filter((s) => s.status !== "gekauft" && s.monat.startsWith(`${jahr}-`)).reduce((a, s) => a + s.displays * s.preis, 0);
}

/**
 * Einkaufsquote (%) ohne Displays: die bisherige Quote enthält sie schon, der Kalender verschiebt nur den Zeitpunkt (keine Doppelzählung).
 */
export function einzelQuoteOhneDisplays(qWE: number, jahresUmsatz: number, displayJahr: number): number {
  return Math.max(0, jahresUmsatz > 0 ? qWE - (displayJahr / jahresUmsatz) * 100 : qWE);
}
