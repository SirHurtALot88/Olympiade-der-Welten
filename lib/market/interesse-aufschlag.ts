/**
 * INTERESSE-STUFEN, DIE RECHNUNG (27.12., Paket KM3, Doku `docs/regeln/interesse-stufen.md`). Rein und browser-tauglich.
 *
 * Jede Stufe zählt, die ernsten am meisten: Der erste ernste Klub (bietet oder will ihn) ist der Normalfall, jeder weitere rund 8 %, interessiert 2 %,
 * beobachtet 0,5 %. Bis 24 % zählt alles voll, darüber bremst es weich und nähert sich 40 %. Keine harte Kante (Hausregel „keine harten Deckel“).
 * Alle Zahlen sind ungemessene Startwerte. Der Marktwert selbst bleibt unverändert.
 */
export const INTERESSE_WERTE = {
  jeWeiterenErnsten: 0.08,
  jeInteressierten: 0.02,
  jeBeobachter: 0.005,
  bremseAb: 0.24,
  naehertSich: 0.4,
} as const;

export type InteresseStufe = "beobachtet" | "interessiert" | "will" | "bietet";

/** Reihenfolge von schwach nach stark. */
export const INTERESSE_REIHE: readonly InteresseStufe[] = ["beobachtet", "interessiert", "will", "bietet"];

export type InteresseZahlen = {
  /** Klubs, die bieten oder ihn wollen (samt Käufer, wenn es einen gibt). */
  ernste: number;
  interessiert: number;
  beobachtet: number;
};

export type InteresseAufschlag = {
  /** Gesamter Aufschlag als Anteil (0,195 = 19,5 %). */
  gesamt: number;
  /** Anteil aus weiteren ernsten Klubs. */
  ausErnsten: number;
  /** Anteil aus Interessierten und Beobachtern. */
  ausZuschauern: number;
};

/** Weiche Bremse: bis `bremseAb` unverändert, darüber nähert sich das Ergebnis `naehertSich`. */
export function weichGebremst(summe: number): number {
  const { bremseAb, naehertSich } = INTERESSE_WERTE;
  if (!(summe > bremseAb)) return Math.max(0, summe);
  const rest = naehertSich - bremseAb;
  return bremseAb + rest * (1 - Math.exp(-(summe - bremseAb) / rest));
}

const r4 = (wert: number) => Math.round(wert * 10000) / 10000;

export function interesseAufschlag(z: InteresseZahlen): InteresseAufschlag {
  const ernst = Math.max(0, z.ernste - 1) * INTERESSE_WERTE.jeWeiterenErnsten;
  const zu = Math.max(0, z.interessiert) * INTERESSE_WERTE.jeInteressierten + Math.max(0, z.beobachtet) * INTERESSE_WERTE.jeBeobachter;
  const gesamt = weichGebremst(ernst + zu);
  // Die Bremse trifft zuerst die Zuschauer-Zeile: die ernsten Klubs behalten, was sie für sich allein brächten.
  const ausErnsten = Math.min(gesamt, weichGebremst(ernst));
  return { gesamt: r4(gesamt), ausErnsten: r4(ausErnsten), ausZuschauern: r4(gesamt - ausErnsten) };
}
