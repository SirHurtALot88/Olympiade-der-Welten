/**
 * Rechnung des Kastens „Hochrechnung und Was-wäre-wenn“. Reine Funktionen; ändert nichts am Forecast-Modell.
 * Standard sind die Displays aus dem Set-Kalender (stecken schon in der Einkaufsquote); gerechnet wird nur die Abweichung davon.
 */
import { monatsende, planAusVerlauf, saisonIndex, spanneFolgemonat } from "./hochrechnung";
import { SET_KALENDER_2027, UMSATZ_FAKTOR, zusatzWirkung, type KalenderSet, type SetArt, type ZusatzMonat } from "./setKalender";
import type { Settings } from "./model";

export type Faktoren = Record<SetArt | "einzel", number>;

export interface Annahme {
  /** Einkauf Einzelkarten je Monat mehr (+) oder weniger (−) in Euro. */
  einzel: number;
  /** "YYYY-MM"; null = laufender Monat. */
  ab: string | null;
  /** Dauer in Monaten. */
  dauer: number;
  /** Displays je Yu-Gi-Oh-Set. */
  jeSet: number;
  faktoren: Faktoren;
  /** Displays bzw. Preis je Set-Id, falls von Hand geändert. */
  displays: Record<string, number>;
  preise: Record<string, number>;
}

export const STANDARD_JE_SET = 4;
export const STANDARD_ANNAHME: Annahme = { einzel: 0, ab: null, dauer: 1, jeSet: STANDARD_JE_SET, faktoren: { ...UMSATZ_FAKTOR }, displays: {}, preise: {} };

const zahl = (v: unknown, min: number, max: number, sonst: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : sonst);

function zahlenListe(v: unknown, max: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= max) out[k] = x;
  return out;
}

/** Gespeicherten Stand prüfen; Unlesbares fällt auf den Standard zurück. */
export function liesAnnahme(roh: string | null): Annahme {
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(roh ?? "null") as Record<string, unknown>;
  } catch {
    return STANDARD_ANNAHME;
  }
  if (!v || typeof v !== "object") return STANDARD_ANNAHME;
  const f = (v.faktoren ?? {}) as Record<string, unknown>;
  return {
    einzel: zahl(v.einzel, -500, 1000, 0),
    ab: typeof v.ab === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v.ab) ? v.ab : null,
    dauer: Math.round(zahl(v.dauer, 1, 12, 1)),
    jeSet: Math.round(zahl(v.jeSet, 0, 8, STANDARD_JE_SET)),
    faktoren: Object.fromEntries(Object.entries(UMSATZ_FAKTOR).map(([k, x]) => [k, zahl(f[k], 0, 10, x)])) as Faktoren,
    displays: zahlenListe(v.displays, 99),
    preise: zahlenListe(v.preise, 9999),
  };
}

export function monatPlus(monat: string, n: number): string {
  const [y, m] = monat.split("-").map(Number);
  const nr = y * 12 + m - 1 + n;
  return `${Math.floor(nr / 12)}-${String((nr % 12) + 1).padStart(2, "0")}`;
}

export interface FolgeMonat {
  monat: string;
  plan: number;
  tief: number;
  hoch: number;
}

/** Monatsende des laufenden Monats und Plan der nächsten Monate; die Schätzung dient dabei als Ist des laufenden Monats. */
export function hochrechnung(daten: { heuteMonat: string; tag: number; tageImMonat: number; istBisHeute: number; monate: { monat: string; u: number }[] }, anzahl = 6) {
  const saison = saisonIndex(daten.monate);
  const verlauf = daten.monate.map((x) => x.u);
  const plan = planAusVerlauf(verlauf, { saison, zielMonat: daten.heuteMonat });
  const ende = monatsende({ istBisHeute: daten.istBisHeute, tag: daten.tag, tageImMonat: daten.tageImMonat, plan });
  verlauf.push(ende.mitte);
  const folge: FolgeMonat[] = [];
  for (let h = 1; h <= anzahl; h++) {
    const monat = monatPlus(daten.heuteMonat, h);
    const p = planAusVerlauf(verlauf, { saison, zielMonat: monat });
    const [unten, oben] = spanneFolgemonat(h);
    folge.push({ monat, plan: p, tief: p * (1 + unten), hoch: p * (1 + oben) });
    verlauf.push(p);
  }
  const rest = (plan * Math.max(0, daten.tageImMonat - daten.tag)) / daten.tageImMonat;
  return { plan, ende, tempo: daten.istBisHeute / Math.max(1, daten.tag), rest, folge };
}

/** Displays eines Sets unter der Annahme: Handwert, sonst „je Set“ für die eingeplanten Yu-Gi-Oh-Sets. */
export function displaysVon(s: KalenderSet, a: Annahme): number {
  if (s.status === "gekauft") return s.displays;
  const pauschal = s.art !== "magic" && s.art !== "pokemon" && s.status !== "moeglich";
  return a.displays[s.id] ?? (pauschal ? a.jeSet : s.displays);
}
export const preisVon = (s: KalenderSet, a: Annahme): number => a.preise[s.id] ?? s.preis;

export interface WirkungMonat {
  monat: string;
  umsatz: number;
  gewinn: number;
  /** Kassenstand gegenüber dem Standard, aufsummiert. */
  geld: number;
}

/** Wirkung der Abweichung vom Standard ab dem laufenden Monat: Einzelkarten plus Displays je Set-Art mit eigenem Faktor. */
export function wirkung(a: Annahme, settings: Pick<Settings, "qZ27" | "qPV" | "diff">, heuteMonat: string, monate = 12, sets: KalenderSet[] = SET_KALENDER_2027): WirkungMonat[] {
  const lauf = (einkaufJeMonat: Record<string, number>, faktor: number, vstAnteil: number): ZusatzMonat[] =>
    zusatzWirkung({ start: heuteMonat, monate, einkaufJeMonat, faktor, qZ: settings.qZ27, qPV: settings.qPV, vstAnteil, diff: settings.diff >= 0.5 });

  const einzel: Record<string, number> = {};
  const ab = a.ab && a.ab > heuteMonat ? a.ab : heuteMonat;
  for (let i = 0; i < a.dauer; i++) einzel[monatPlus(ab, i)] = a.einzel;

  const jeArt = new Map<SetArt, Record<string, number>>();
  for (const s of sets) {
    if (s.status === "gekauft") continue;
    const delta = displaysVon(s, a) * preisVon(s, a) - s.displays * s.preis;
    if (!delta) continue;
    const e = jeArt.get(s.art) ?? {};
    e[s.monat] = (e[s.monat] ?? 0) + delta;
    jeArt.set(s.art, e);
  }

  const laeufe = [lauf(einzel, a.faktoren.einzel, 0), ...[...jeArt].map(([art, e]) => lauf(e, a.faktoren[art], 1))];
  let geld = 0;
  return laeufe[0].map((x, i) => {
    const umsatz = laeufe.reduce((s, l) => s + l[i].dUmsatz, 0);
    const gewinn = laeufe.reduce((s, l) => s + l[i].dGewinn, 0);
    geld += gewinn;
    return { monat: x.monat, umsatz, gewinn, geld };
  });
}

/** Summen über die ersten `h` Monate; `tief` = niedrigster Kassenstand gegenüber dem Standard (0, wenn er nie darunter liegt). */
export function horizont(w: WirkungMonat[], h: number): { umsatz: number; gewinn: number; tief: number } {
  const teil = w.slice(0, h);
  return { umsatz: teil.reduce((s, x) => s + x.umsatz, 0), gewinn: teil.reduce((s, x) => s + x.gewinn, 0), tief: Math.min(0, ...teil.map((x) => x.geld)) };
}
