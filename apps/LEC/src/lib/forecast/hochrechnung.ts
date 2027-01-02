/**
 * Hochrechnung: Plan für den nächsten Monat, Schätzung zum Monatsende und Spannen für Folgemonate. Reine Funktionen, keine Datenbank.
 * Gewichte und Spannen stammen aus der Rückrechnung vom 02.01.2027 (14 Monate Tagesdaten, 48 Monate Monatsdaten).
 */

/** Gewicht je Mittelungsfenster (Zahl der letzten abgeschlossenen Monate). */
const PLAN_FENSTER = [
  { n: 3, w: 0.5 },
  { n: 6, w: 0.3 },
  { n: 12, w: 0.2 },
] as const;

export const SAISON_GEWICHT = 0.25;

export interface PlanOpts {
  /** Saisonfaktor je Kalendermonat (Index 0 = Januar), z. B. aus `saisonIndex`. */
  saison?: number[];
  /** Zu planender Monat "YYYY-MM"; die Werte in `monate` sind die Monate direkt davor. */
  zielMonat?: string;
  /** Anteil, mit dem der Saisonfaktor wirkt (0 = gar nicht). */
  saisonGewicht?: number;
}

const mittel = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/** "YYYY-MM" → fortlaufende Monatsnummer. */
function monatNr(s: string): number {
  const [y, m] = s.split("-");
  return Number(y) * 12 + (Number(m) - 1);
}

/**
 * Plan = 0,5·Ø(letzte 3) + 0,3·Ø(letzte 6) + 0,2·Ø(letzte 12), `monate` ältester zuerst; bei weniger Monaten mit dem vorhandenen.
 * Der Saisonfaktor wirkt nur mit `saison` und `zielMonat`; jedes Fenster wird durch den Ø der Faktoren seiner Monate entsaisoniert.
 */
export function planAusVerlauf(monate: number[], opts: PlanOpts = {}): number {
  if (!monate.length) return 0;
  const { saison, zielMonat, saisonGewicht = SAISON_GEWICHT } = opts;
  const faktor = (nr: number) => (saison ? 1 + saisonGewicht * ((saison[((nr % 12) + 12) % 12] ?? 1) - 1) : 1);
  const ziel = saison && zielMonat ? monatNr(zielMonat) : null;
  let plan = 0;
  for (const { n, w } of PLAN_FENSTER) {
    const basis = monate.slice(-n);
    let wert = mittel(basis);
    if (ziel !== null) wert *= faktor(ziel) / (mittel(basis.map((_, i) => faktor(ziel - basis.length + i))) || 1);
    plan += w * wert;
  }
  return plan;
}

function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
}

/**
 * Saisonindex je Kalendermonat (Index 0 = Januar, Mittel 1): Median des Verhältnisses zum zentrierten 12-Monats-Schnitt (2×12 MA).
 * Fehlt auch nur einem Kalendermonat ein Verhältnis (unter 24 lückenlosen Monaten), sind alle Faktoren 1.
 */
export function saisonIndex(umsaetze: { monat: string; u: number }[]): number[] {
  const werte = new Map(umsaetze.map((x) => [monatNr(x.monat), x.u]));
  const verh: number[][] = Array.from({ length: 12 }, () => []);
  for (const [nr, u] of werte) {
    let summe = 0;
    let voll = true;
    for (let i = -6; i <= 6 && voll; i++) {
      const v = werte.get(nr + i);
      if (v === undefined) voll = false;
      else summe += Math.abs(i) === 6 ? v / 2 : v;
    }
    if (voll && summe > 0) verh[nr % 12].push(u / (summe / 12));
  }
  const eins = Array<number>(12).fill(1);
  if (verh.some((v) => !v.length)) return eins;
  const roh = verh.map(median);
  const m = mittel(roh);
  return m > 0 ? roh.map((x) => x / m) : eins;
}

/** Spanne [unten, oben] als Anteile (Ist / Schätzung − 1). */
export type Spanne = [unten: number, oben: number];

interface Stuetze {
  x: number;
  s: Spanne;
}

/** Lineare Interpolation zwischen Stützstellen (aufsteigend in x), außerhalb konstant. */
function interpoliere(punkte: Stuetze[], x: number): Spanne {
  const j = punkte.findIndex((p) => p.x >= x);
  if (j === 0) return [...punkte[0].s];
  if (j < 0) return [...punkte[punkte.length - 1].s];
  const a = punkte[j - 1];
  const b = punkte[j];
  const t = (x - a.x) / (b.x - a.x);
  return [a.s[0] + t * (b.s[0] - a.s[0]), a.s[1] + t * (b.s[1] - a.s[1])];
}

/** Spanne der Monatsend-Schätzung je Tag (Rückrechnung 02.01.2027). Am letzten Tag des Monats gilt [0, 0]. */
export const SPANNE_MONATSENDE: Record<number, Spanne> = {
  1: [-0.25, 0.3],
  5: [-0.1, 0.13],
  10: [-0.09, 0.18],
  15: [-0.08, 0.18],
  20: [-0.07, 0.1],
  25: [-0.04, 0.09],
};

export interface MonatsendeEingabe {
  istBisHeute: number;
  /** Tag des Monats, 1 = erster. */
  tag: number;
  tageImMonat: number;
  plan: number;
  /** Trägheit: bei Tag k zählen Ist-Tempo und Plan je zur Hälfte. */
  k?: number;
}

/** Schätzung = ist + (N−d)·(w·ist/d + (1−w)·plan/N), w = d/(d+k). `tief` liegt nie unter dem schon gebuchten Ist. */
export function monatsende({ istBisHeute, tag, tageImMonat, plan, k = 15 }: MonatsendeEingabe): { mitte: number; tief: number; hoch: number } {
  const N = tageImMonat;
  const d = Math.min(N, Math.max(1, tag));
  const w = d / (d + k);
  const mitte = istBisHeute + (N - d) * ((w * istBisHeute) / d + ((1 - w) * plan) / N);
  const punkte = Object.entries(SPANNE_MONATSENDE)
    .map(([x, s]) => ({ x: Number(x), s }))
    .filter((p) => p.x < N);
  punkte.push({ x: N, s: [0, 0] });
  const [unten, oben] = interpoliere(punkte, d);
  return { mitte, tief: Math.max(mitte * (1 + unten), Math.min(istBisHeute, mitte)), hoch: mitte * (1 + oben) };
}

/** Spanne für Folgemonate je Monate voraus (Rückrechnung 02.01.2027). */
export const SPANNE_FOLGEMONATE: Record<number, Spanne> = {
  1: [-0.3, 0.35],
  3: [-0.4, 0.5],
  6: [-0.45, 0.7],
};

/** Spanne für den Monat `h` Monate voraus: interpoliert, über dem letzten Punkt konstant. */
export function spanneFolgemonat(h: number): Spanne {
  return interpoliere(
    Object.entries(SPANNE_FOLGEMONATE).map(([x, s]) => ({ x: Number(x), s })),
    h,
  );
}
