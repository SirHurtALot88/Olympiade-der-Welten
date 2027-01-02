/**
 * Reiter „eBay Verkäufe“ (02.01.2027): die bisherige Excel-Tabelle (Blatt „eBay Verkäufe“) lebt jetzt in LEC.
 * Je Monat eine Zeile; eingegeben werden Umsatz, Kosten, Inventar usw., alles andere rechnet LEC mit denselben Formeln wie die Excel.
 * Reine Rechnung ohne Datenbank, damit Seite (Browser) und Server dieselbe Funktion benutzen.
 */

/** Eingabespalten wie in der Excel: B Umsatz eBay, C Verkaufskosten, M Inventar, O Artikel, P EK eBay etc., Q EK Cardmarket, R Briefmarken/Büromaterial, S Fixkosten, T Sonstiges. */
export const EINGABE_FELDER = ["b", "c", "m", "o", "p", "q", "r", "s", "t"] as const;
export type EingabeFeld = (typeof EINGABE_FELDER)[number];

export interface VerkaufZeile {
  /** "JJJJ-MM" */
  monat: string;
  /** Rohtext der Zelle: Zahl ("1000.50") oder einfache Rechnung ("=10+20+30"); null = leer. */
  b: string | null;
  c: string | null;
  m: string | null;
  o: string | null;
  p: string | null;
  q: string | null;
  r: string | null;
  s: string | null;
  t: string | null;
  /** Teiler für Umsatz/Netto je Tag; null = Tage des Monats (laufender Monat: Tage bis heute, wie „=DAY(heute)“ in der Excel). */
  tage: number | null;
  /** Eigener Teiler für „Netto / Tag“, falls er vom Teiler für „Umsatz / Tag“ abweicht (zwei alte Zeilen der Excel); sonst weglassen. */
  tageK?: number | null;
  /** Marge-Spalten (V, W, X) gibt es erst ab einem bestimmten Monat. */
  marge: boolean;
}

export interface SummenBereich {
  von: string;
  bis: string;
}

export interface VerkaufTabelle {
  notizen: string[];
  zeilen: VerkaufZeile[];
  /** Bereiche der Summenzeile (in der Excel von Hand gesetzt, daher einstellbar). */
  bereiche: { bc: SummenBereich; pqrsu: SummenBereich; jk: SummenBereich };
  /** Umsatz nach Kosten (Spalte E) der Summenzeile: in der Excel ein fest eingetippter Wert. */
  summeE: number | null;
}

/** Kleiner, sicherer Rechner für Zelleneingaben: Zahlen, + - * / und Klammern, Dezimalpunkt oder -komma. Kein eval. */
export function rechne(eingabe: string | null | undefined): number | null {
  if (eingabe === null || eingabe === undefined) return null;
  let t = String(eingabe).trim();
  if (!t) return null;
  if (t.startsWith("=")) t = t.slice(1);
  t = t.replace(/\s+/g, "").replace(/€/g, "");
  if (!t) return null;
  // Komma als Dezimalzeichen, Punkt bleibt Dezimalpunkt (Punkt vor genau drei Ziffern gilt neben einem Komma als Tausenderpunkt: "1.000,50").
  if (t.includes(",")) t = t.replace(/(?<=\d)\.(?=\d{3}(?!\d))/g, "").replace(/,/g, ".");
  let i = 0;
  const fail = Symbol("fail");
  const zahl = (): number | typeof fail => {
    const m = /^\d*\.?\d+|^\d+\.?/.exec(t.slice(i));
    if (!m) return fail;
    i += m[0].length;
    return Number(m[0]);
  };
  const faktor = (): number | typeof fail => {
    if (t[i] === "-") {
      i++;
      const v = faktor();
      return v === fail ? fail : -v;
    }
    if (t[i] === "+") {
      i++;
      return faktor();
    }
    if (t[i] === "(") {
      i++;
      const v = summe();
      if (v === fail || t[i] !== ")") return fail;
      i++;
      return v;
    }
    return zahl();
  };
  const produkt = (): number | typeof fail => {
    let v = faktor();
    while (v !== fail && (t[i] === "*" || t[i] === "/")) {
      const op = t[i++];
      const w = faktor();
      if (w === fail) return fail;
      v = op === "*" ? v * w : w === 0 ? fail : v / w;
    }
    return v;
  };
  const summe = (): number | typeof fail => {
    let v = produkt();
    while (v !== fail && (t[i] === "+" || t[i] === "-")) {
      const op = t[i++];
      const w = produkt();
      if (w === fail) return fail;
      v = op === "+" ? v + w : v - w;
    }
    return v;
  };
  const v = summe();
  if (v === fail || i !== t.length || !Number.isFinite(v)) return null;
  return v;
}

/** Ist die Eingabe leer oder rechenbar? (Sonst lehnt die Seite sie ab.) */
export function eingabeGueltig(eingabe: string | null | undefined): boolean {
  if (eingabe === null || eingabe === undefined || !String(eingabe).trim() || String(eingabe).trim() === "=") return true;
  return rechne(eingabe) !== null;
}

export const MONAT_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function tageImMonat(monat: string): number {
  return new Date(Date.UTC(Number(monat.slice(0, 4)), Number(monat.slice(5, 7)), 0)).getUTCDate();
}

const zahlOder0 = (v: string | null): number => rechne(v) ?? 0;
const teile = (a: number, b: number): number | null => (b === 0 ? null : a / b);

/** Ab hier Regelbesteuerung: eingetragen wird weiter wie bei eBay angezeigt (brutto), gerechnet wird ohne Umsatzsteuer. */
export const UST_AB_MONAT = "2027-01";
const UST_SATZ = 0.19;
/** Anteil Umsatzsteuer am Bruttoumsatz je Monat, aus den Bestellungen; ohne Angabe gilt der volle Satz. */
export type UstQuoten = Record<string, number>;

export interface BerechneteZeile {
  /** Umsatzsteuer im Umsatz (vor 2027 immer 0). */
  ust: number;
  e: number;
  g: number | null;
  i: number | null;
  j: number | null;
  k: number | null;
  n: number;
  u: number;
  v: number | null;
  w: number | null;
  x: number | null;
  /** Gewinn, Inventar-Änderung usw. nur zum Anzeigen; Teiler für J/K. */
  tage: number;
}

/** `heute` ist der Berliner Tag "JJJJ-MM-TT". Leere Zellen zählen wie in Excel als 0. */
export function berechneZeile(z: VerkaufZeile, vorher: VerkaufZeile | null, heute: string, quoten?: UstQuoten): BerechneteZeile {
  const mitUst = z.monat >= UST_AB_MONAT;
  const brutto = zahlOder0(z.b);
  const ust = mitUst ? brutto * (quoten?.[z.monat] ?? UST_SATZ / (1 + UST_SATZ)) : 0;
  // b und c sind ab 2027 die Beträge ohne Umsatzsteuer (eBay-Kosten enthalten 19 %, die als Vorsteuer zurückkommt).
  const b = brutto - ust;
  const c = mitUst ? zahlOder0(z.c) / (1 + UST_SATZ) : zahlOder0(z.c);
  const m = zahlOder0(z.m);
  const e = b - c;
  const tageDe = (t: number | null) => t ?? (z.monat === heute.slice(0, 7) ? Number(heute.slice(8, 10)) : tageImMonat(z.monat));
  const tage = tageDe(z.tage);
  const tageK = z.tageK === undefined ? tage : tageDe(z.tageK);
  const u = e - zahlOder0(z.p) - zahlOder0(z.q) - zahlOder0(z.r) - zahlOder0(z.s) - zahlOder0(z.t);
  return {
    ust,
    e,
    g: teile(c, b),
    i: teile(c + zahlOder0(z.r), b),
    j: teile(brutto, tage),
    k: teile(e, tageK),
    n: m * 0.33,
    u,
    v: z.marge ? teile(u, e + (m - (vorher ? zahlOder0(vorher.m) : 0)) / 3) : null,
    w: z.marge ? teile(u, e) : null,
    // Mat-Quote überall brutto (Einkauf geteilt durch den Umsatz, wie er bei eBay steht), auch ab 2027
    x: z.marge ? teile(zahlOder0(z.q), brutto) : null,
    tage,
  };
}

export interface Summenzeile {
  b: number;
  c: number;
  e: number | null;
  g: number | null;
  i: number | null;
  j: number | null;
  k: number | null;
  p: number;
  q: number;
  r: number;
  s: number;
  t: number;
  u: number;
  x: number | null;
}

const imBereich = (monat: string, b: SummenBereich) => monat >= b.von && monat <= b.bis;

export function berechneSummen(t: VerkaufTabelle, heute: string, quoten?: UstQuoten): Summenzeile {
  const zeilen = t.zeilen;
  const ber = zeilen.map((z, i) => berechneZeile(z, i > 0 ? zeilen[i - 1] : null, heute, quoten));
  const summe = (bereich: SummenBereich, f: (z: VerkaufZeile, r: BerechneteZeile) => number) => zeilen.reduce((s, z, i) => (imBereich(z.monat, bereich) ? s + f(z, ber[i]) : s), 0);
  const mittel = (bereich: SummenBereich, f: (r: BerechneteZeile) => number | null) => {
    const werte = zeilen.flatMap((z, i) => (imBereich(z.monat, bereich) ? [f(ber[i])] : [])).filter((v): v is number => v !== null);
    return werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : null;
  };
  const b = summe(t.bereiche.bc, (z) => zahlOder0(z.b));
  const c = summe(t.bereiche.bc, (z) => zahlOder0(z.c));
  const p = summe(t.bereiche.pqrsu, (z) => zahlOder0(z.p));
  const q = summe(t.bereiche.pqrsu, (z) => zahlOder0(z.q));
  const r = summe(t.bereiche.pqrsu, (z) => zahlOder0(z.r));
  const s = summe(t.bereiche.pqrsu, (z) => zahlOder0(z.s));
  return {
    b,
    c,
    e: t.summeE,
    g: teile(c, b),
    i: teile(c + r, b),
    j: mittel(t.bereiche.jk, (x) => x.j),
    k: mittel(t.bereiche.jk, (x) => x.k),
    p,
    q,
    r,
    s,
    t: p + q + r + s,
    u: summe(t.bereiche.pqrsu, (_z, x) => x.u),
    x: teile(q, b),
  };
}

/** Neue Monatszeile wie bisher von Hand: Fixkosten (S) und Teiler-Regel vom Vormonat, alles andere leer. */
export function neueZeile(monat: string, vorher: VerkaufZeile | null): VerkaufZeile {
  return { monat, b: null, c: null, m: null, o: null, p: null, q: null, r: null, s: vorher?.s ?? null, t: null, tage: null, marge: true };
}
