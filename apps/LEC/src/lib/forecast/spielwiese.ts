/**
 * Spielwiese im Forecast: Was-wäre-wenn je Monat für 2027 und 2028. Reine Funktionen, keine Datenbank, ändert nichts am Gespeicherten.
 * Basis ist das Forecast-Modell ohne frühere Spielwiesen-Übernahme; gerechnet werden nur die Abweichungen davon als Aufschlag auf
 * Umsatz, Kosten und Umsatzsteuer. Nur `uebernahme` erzeugt daraus Anpassungen für das gespeicherte Szenario.
 */
import { ustLiquiditaet, type UstRegel } from "../tax/zahlung";
import { UST_IN_BRUTTO } from "../tax/regime";
import { spanneFolgemonat } from "./hochrechnung";
import { buildModel, istAnteil, totals, zahllast, type Adjustment, type EuerMonat, type Factors, type Posten, type Row, type Settings } from "./model";
import { EINZEL_KURVE, PM_STANDARD, SET_KALENDER_2027, UMSATZ_FAKTOR, VERKAUFSKURVE, type KalenderSet } from "./setKalender";

export const TAG = "spielwiese";
export const JAHRE = [2027, 2028] as const;
export type Jahr = (typeof JAHRE)[number];
export const MONATE: string[] = JAHRE.flatMap((y) => Array.from({ length: 12 }, (_, m) => `${y}-${String(m + 1).padStart(2, "0")}`));

export const POSITIONEN = ["umsatz", "nachkauf", "ygo", "pm", "verkauf", "fix"] as const;
export type Position = (typeof POSITIONEN)[number];
export const POSITION_NAME: Record<Position, string> = {
  umsatz: "Umsatz",
  nachkauf: "Nachkauf Einzelkarten",
  ygo: "Displays Yu-Gi-Oh",
  pm: "Displays Pokémon/Magic",
  verkauf: "Verkaufskosten (eBay Gebühren und Anzeigen)",
  fix: "Fixkosten und Porto",
};

export const FAKTOR_KEYS = ["einzel", "core", "sonder", "deckbuild", "pokemon_magic"] as const;
export type FaktorKey = (typeof FAKTOR_KEYS)[number];
export type DisplayArt = Exclude<FaktorKey, "einzel">;
export const STANDARD_FAKTOREN: Record<FaktorKey, number> = {
  einzel: UMSATZ_FAKTOR.einzel,
  core: UMSATZ_FAKTOR.core,
  sonder: UMSATZ_FAKTOR.sonder,
  deckbuild: UMSATZ_FAKTOR.deckbuild,
  pokemon_magic: UMSATZ_FAKTOR.pokemon,
};

/** "wert" ersetzt den Standard, "plus" kommt auf den Standard obendrauf. */
export interface Eingriff {
  art: "wert" | "plus";
  v: number;
}

export interface Dazukauf {
  id: string;
  monat: string;
  art: DisplayArt;
  /** Brutto. */
  betrag: number;
}

export const ANSCHAFFUNG_ARTEN = ["computer", "gwg", "sammelposten", "afa"] as const;
export type AnschaffungArt = (typeof ANSCHAFFUNG_ARTEN)[number];

export interface Anschaffung {
  id: string;
  name: string;
  brutto: number;
  monat: string;
  /** Betrieblicher Anteil in %. */
  anteil: number;
  art: AnschaffungArt;
  /** Nutzungsdauer, nur bei "afa". */
  jahre: number;
}

export interface Szenario {
  werte: Partial<Record<Position, Record<string, Eingriff>>>;
  dazu: Dazukauf[];
  anschaffungen: Anschaffung[];
  faktoren: Record<FaktorKey, number>;
  /** Gewinngrenzen je Jahr, nur falls in der Spielwiese eingegeben. */
  grenzen: Partial<Record<string, number>>;
}

export const leeresSzenario = (grenzen: Szenario["grenzen"] = {}): Szenario => ({ werte: {}, dazu: [], anschaffungen: [], faktoren: { ...STANDARD_FAKTOREN }, grenzen: { ...grenzen } });

// ---------------------------------------------------------------- Anschaffungen

const r2 = (n: number) => Math.round(n * 100) / 100;
export const nettoVon = (brutto: number) => r2(brutto / (1 + 0.19));

/** Hinweis, wenn die gewählte Art zum Betrag nicht passt, sonst null. */
export function pruefeAnschaffung(a: Pick<Anschaffung, "brutto" | "art" | "jahre">): string | null {
  if (!(a.brutto > 0)) return "Bitte einen Betrag über 0 eingeben.";
  const netto = nettoVon(a.brutto);
  if (a.art === "gwg" && netto > 800) return "Geringwertiges Wirtschaftsgut geht nur bis 800 € netto.";
  if (a.art === "sammelposten" && (netto < 250 || netto > 1000)) return "Der Sammelposten geht nur von 250 € bis 1.000 € netto.";
  if (a.art === "afa" && !(a.jahre >= 1 && a.jahre <= 50)) return "Nutzungsdauer von 1 bis 50 Jahren eingeben.";
  return null;
}

/** Vorsteuer auf den betrieblichen Anteil; unter 10 % betrieblicher Nutzung gibt es keine. */
export function vorsteuerVon(a: Pick<Anschaffung, "brutto" | "anteil">): number {
  return a.anteil >= 10 ? a.brutto * UST_IN_BRUTTO * (a.anteil / 100) : 0;
}

/** Gewinnmindernder Betrag je Monat ("YYYY-MM") innerhalb von 2027 und 2028. */
export function aufwandJeMonat(a: Anschaffung): Record<string, number> {
  const out: Record<string, number> = {};
  const start = MONATE.indexOf(a.monat);
  if (start < 0 || pruefeAnschaffung(a)) return out;
  const basis = (a.anteil >= 10 ? a.brutto / (1 + 0.19) : a.brutto) * (a.anteil / 100);
  const buche = (i: number, v: number) => {
    if (i < MONATE.length) out[MONATE[i]] = (out[MONATE[i]] ?? 0) + v;
  };
  if (a.art === "computer" || a.art === "gwg") buche(start, basis);
  else if (a.art === "sammelposten") {
    buche(start, basis / 5);
    // Ab dem Folgejahr je ein Fünftel, gleichmäßig auf die Monate verteilt.
    const kaufJahr = a.monat.slice(0, 4);
    MONATE.forEach((m, i) => {
      if (m.slice(0, 4) > kaufJahr) buche(i, basis / 60);
    });
  } else for (let i = 0; i < a.jahre * 12; i++) buche(start + i, basis / (a.jahre * 12));
  return out;
}

// ---------------------------------------------------------------- Grundlage

export interface MonatsBasis {
  monat: string;
  jahr: Jahr;
  /** Fertiger EÜR-Monat: nichts zu ändern. */
  fest: boolean;
  U: number;
  WE: number;
  Z: number;
  /** Fixkosten inklusive Porto und Verpackung. */
  R: number;
  /** Ergebnis vor und nach Umsatzsteuer laut Modell. */
  E: number;
  En: number;
  Zl: number;
  nachkauf: number;
  ygo: number;
  pm: number;
  /** Faktor-Art für zusätzliche Yu-Gi-Oh-Displays dieses Monats. */
  ygoArt: DisplayArt;
  /** Umsatz-Spanne als Anteil [vorsichtig, gut]. */
  spanne: [number, number];
}

export interface Grundlage {
  monate: MonatsBasis[];
  settings: Settings;
  ustRegel: UstRegel;
  heuteMonat: string;
  zl2026: number[];
}

export interface GrundlageEingabe {
  rows: Record<2026 | 2027 | 2028, Row[]>;
  settings: Settings;
  ustRegel: UstRegel;
  heuteMonat: string;
  /** Schätzung zum Monatsende des laufenden Monats (aus der Hochrechnung). */
  ende?: { mitte: number; tief: number; hoch: number };
  sets?: KalenderSet[];
}

const monatNr = (s: string) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)) - 1;

export function baueGrundlage({ rows, settings, ustRegel, heuteMonat, ende, sets = SET_KALENDER_2027 }: GrundlageEingabe): Grundlage {
  const yugioh = (s: KalenderSet) => s.art !== "magic" && s.art !== "pokemon" && s.status !== "gekauft";
  const ygoJe = new Map<string, number>();
  const artJe = new Map<string, DisplayArt>();
  for (const s of sets.filter(yugioh)) {
    if (!(s.displays > 0)) continue;
    ygoJe.set(s.monat, (ygoJe.get(s.monat) ?? 0) + s.displays * s.preis);
    if (!artJe.has(s.monat)) artJe.set(s.monat, s.art === "premium" ? "sonder" : (s.art as DisplayArt));
  }
  const monate: MonatsBasis[] = [];
  for (const y of JAHRE) {
    const jahrWE = rows[y].reduce((a, r) => a + r.WE, 0);
    const displays = MONATE.filter((m) => m.startsWith(`${y}-`)).reduce((a, m) => a + (ygoJe.get(m) ?? 0) + (PM_STANDARD[m] ?? 0), 0);
    // Die Einkaufsquote des Modells enthält die Displays schon: der Nachkauf ist der Rest, der Kalender verschiebt nur den Zeitpunkt.
    const anteil = jahrWE > 0 ? Math.max(0, 1 - displays / jahrWE) : 0;
    rows[y].forEach((r) => {
      const monat = `${y}-${String(r.m + 1).padStart(2, "0")}`;
      const fest = r.ist || (!!r.vorlaeufig && !r.laufend);
      const h = monatNr(monat) - monatNr(heuteMonat);
      let spanne: [number, number] = [0, 0];
      if (!fest && h > 0) spanne = spanneFolgemonat(h);
      else if (!fest && h === 0 && ende && ende.mitte > 0) spanne = [ende.tief / ende.mitte - 1, ende.hoch / ende.mitte - 1];
      monate.push({
        monat,
        jahr: y,
        fest,
        U: r.U,
        WE: r.WE,
        Z: r.Z,
        R: r.R,
        E: r.E,
        En: r.En,
        Zl: r.Zl,
        nachkauf: fest ? r.WE : r.WE * anteil,
        ygo: fest ? 0 : (ygoJe.get(monat) ?? 0),
        pm: fest ? 0 : (PM_STANDARD[monat] ?? 0),
        ygoArt: artJe.get(monat) ?? "core",
        spanne,
      });
    });
  }
  return { monate, settings, ustRegel, heuteMonat, zl2026: rows[2026].map((r) => r.Zl) };
}

// ---------------------------------------------------------------- Rechnung

export interface MonatsErgebnis {
  monat: string;
  std: Record<Position, number>;
  wert: Record<Position, number>;
  /** Umsatz aus zusätzlichem (oder gestrichenem) Einkauf. */
  zusatz: number;
  /** Abweichung gegenüber der Basis: Umsatz, Wareneinkauf, Gebühren, Fixkosten samt Abschreibung, Zahllast. */
  dU: number;
  dWE: number;
  dZ: number;
  dR: number;
  dZl: number;
  aufwand: number;
  /** Summe der dazugekauften Displays dieses Monats. */
  dazu: number;
  /** Geld, das im Monat zu- oder abfließt (nach Umsatzsteuer-Zahlung). */
  kasse: number;
}

export interface JahresErgebnis {
  umsatz: number;
  gewinn: number;
  vorsichtig: number;
  gut: number;
}

export interface Ergebnis {
  monate: MonatsErgebnis[];
  jahre: Record<Jahr, JahresErgebnis>;
  /** Kassenwirkung 2027, aufsummiert ab Januar (Start 0). */
  kasse2027: number[];
  tiefsteKasse: number;
}

const quoten = (s: Settings, y: Jahr) => ({ qWE: (y === 2027 ? s.qWE27 : s.qWE28) / 100, qZ: (y === 2027 ? s.qZ27 : s.qZ28) / 100, qPV: s.qPV / 100 });

export function rechneSzenario(g: Grundlage, sz: Szenario): Ergebnis {
  const regel = { ...g.settings, entnahme: 0 };
  const n = g.monate.length;
  const wertVon = (m: MonatsBasis, pos: Position, std: number): number => {
    const e = m.fest ? undefined : sz.werte[pos]?.[m.monat];
    return !e ? std : Math.max(0, e.art === "wert" ? e.v : std + e.v);
  };

  // 1. Umsatz-Eingriff und Einkauf; daraus die Käufe, die zusätzlichen Umsatz bringen.
  const kaeufe: number[] = Array(n).fill(0); // Displays: Betrag × Faktor je Kaufmonat
  const kaeufeEinzel: number[] = Array(n).fill(0); // Einzelkarten: Betrag × Faktor je Kaufmonat
  const vor = g.monate.map((m, i) => {
    const q = quoten(g.settings, m.jahr);
    const umsatz = wertVon(m, "umsatz", m.U);
    const dUo = umsatz - m.U;
    const nachStd = m.fest ? m.nachkauf : Math.max(0, m.nachkauf + q.qWE * dUo);
    const nachkauf = wertVon(m, "nachkauf", nachStd);
    const ygo = wertVon(m, "ygo", m.ygo);
    const pm = wertVon(m, "pm", m.pm);
    const dazu = m.fest ? [] : sz.dazu.filter((d) => d.monat === m.monat);
    const dazuYgo = dazu.filter((d) => d.art !== "pokemon_magic").reduce((a, d) => a + d.betrag, 0);
    const dazuPm = dazu.filter((d) => d.art === "pokemon_magic").reduce((a, d) => a + d.betrag, 0);
    kaeufeEinzel[i] = (nachkauf - nachStd) * sz.faktoren.einzel;
    kaeufe[i] =
      (ygo - m.ygo) * sz.faktoren[m.ygoArt] +
      (pm - m.pm) * sz.faktoren.pokemon_magic +
      dazu.reduce((a, d) => a + d.betrag * sz.faktoren[d.art], 0);
    return { q, umsatz, dUo, nachStd, nachkauf, ygo, pm, dazuSumme: dazuYgo + dazuPm };
  });

  // 2. Anschaffungen.
  const aufwand: Record<string, number> = {};
  const geldRaus: number[] = Array(n + 1).fill(0);
  for (const a of sz.anschaffungen) {
    const i = MONATE.indexOf(a.monat);
    if (i < 0 || pruefeAnschaffung(a)) continue;
    geldRaus[i] += a.brutto;
    geldRaus[i + 1] -= vorsteuerVon(a);
    for (const [m, v] of Object.entries(aufwandJeMonat(a))) aufwand[m] = (aufwand[m] ?? 0) + v;
  }

  // 3. Monate.
  const monate = g.monate.map((m, i): MonatsErgebnis => {
    const v = vor[i];
    let zusatz = 0;
    if (!m.fest) for (let k = 0; k <= i; k++) zusatz += kaeufe[k] * (VERKAUFSKURVE[i - k] ?? 0) + kaeufeEinzel[k] * (EINZEL_KURVE[i - k] ?? 0);
    zusatz = Math.max(zusatz, -v.umsatz);
    const dU = v.dUo + zusatz;
    const verkaufStd = m.fest ? m.Z : Math.max(0, m.Z + v.q.qZ * dU);
    const fixStd = m.fest ? m.R : Math.max(0, m.R + v.q.qPV * dU);
    const std: Record<Position, number> = { umsatz: m.U, nachkauf: v.nachStd, ygo: m.ygo, pm: m.pm, verkauf: verkaufStd, fix: fixStd };
    const wert: Record<Position, number> = { umsatz: v.umsatz, nachkauf: v.nachkauf, ygo: v.ygo, pm: v.pm, verkauf: wertVon(m, "verkauf", verkaufStd), fix: wertVon(m, "fix", fixStd) };
    const ausUmsatz = v.nachStd - m.nachkauf; // Wareneinkauf, der dem Umsatz-Eingriff folgt
    const einzel = v.nachkauf - v.nachStd;
    const display = v.ygo - m.ygo + (v.pm - m.pm) + v.dazuSumme;
    const dWE = ausUmsatz + einzel + display;
    const dZ = wert.verkauf - m.Z;
    const dR = wert.fix - m.R;
    // Zahllast ist linear: Umsatz-Eingriff wie das Modell, zusätzliche Einzelkarten privat (§ 25a), Displays mit voller Vorsteuer.
    const dZl =
      zahllast(v.dUo, ausUmsatz, 0, 0, regel) +
      zahllast(zusatz, einzel, 0, 0, { ...regel, vstWE: 0 }) +
      zahllast(0, display, 0, 0, { ...regel, vstWE: 100 }) +
      zahllast(0, 0, dZ, dR, regel);
    return { monat: m.monat, std, wert, zusatz, dU, dWE, dZ, dR, dZl, aufwand: aufwand[m.monat] ?? 0, dazu: v.dazuSumme, kasse: 0 };
  });

  // 4. Jahre samt vorsichtig/gut (Umsatz am Rand der Spanne, Einkauf, Gebühren und Porto folgen).
  const jahre = {} as Record<Jahr, JahresErgebnis>;
  for (const y of JAHRE) {
    const j: JahresErgebnis = { umsatz: 0, gewinn: 0, vorsichtig: 0, gut: 0 };
    let dV = 0;
    let dG = 0;
    g.monate.forEach((m, i) => {
      if (m.jahr !== y) return;
      const e = monate[i];
      j.umsatz += m.U + e.dU;
      j.gewinn += m.En + e.dU - e.dWE - e.dZ - e.dR - e.aufwand - e.dZl;
      const q = vor[i].q;
      const rand = (anteil: number) => {
        const d = vor[i].umsatz * anteil;
        return d * (1 - q.qWE - q.qZ - q.qPV) - zahllast(d, q.qWE * d, q.qZ * d, q.qPV * d, regel);
      };
      dV += rand(m.spanne[0]);
      dG += rand(m.spanne[1]);
    });
    j.vorsichtig = j.gewinn + dV;
    j.gut = j.gewinn + dG;
    jahre[y] = j;
  }

  // 5. Kasse 2027: Ergebnis vor Steuer, Einkauf zum Zahlzeitpunkt, Anschaffungen brutto, Umsatzsteuer zur Fälligkeit.
  const zl = (y: Jahr) => g.monate.flatMap((m, i) => (m.jahr === y ? [m.Zl + monate[i].dZl] : []));
  const liq = ustLiquiditaet({ 2026: g.zl2026, 2027: zl(2027), 2028: zl(2028) }, g.ustRegel);
  g.monate.forEach((m, i) => {
    const e = monate[i];
    const verschoben = m.fest ? 0 : m.WE - m.nachkauf - m.ygo - m.pm;
    e.kasse = m.E + verschoben + e.dU - e.dWE - e.dZ - e.dR - geldRaus[i] - liq.zahlung[m.jahr][i % 12];
  });
  let cum = 0;
  const kasse2027 = monate.slice(0, 12).map((e) => (cum += e.kasse));
  return { monate, jahre, kasse2027, tiefsteKasse: Math.min(0, ...kasse2027) };
}

/** Wirkung eines einzelnen Eingriffs auf den Gewinn nach Umsatzsteuer je Jahr. */
export function wirkungZelle(g: Grundlage, sz: Szenario, pos: Position, monat: string): Record<Jahr, number> {
  return differenz(g, sz, setzeEingriff(sz, pos, monat, null));
}

export function differenz(g: Grundlage, mit: Szenario, ohne: Szenario): Record<Jahr, number> {
  const a = rechneSzenario(g, mit);
  const b = rechneSzenario(g, ohne);
  return { 2027: a.jahre[2027].gewinn - b.jahre[2027].gewinn, 2028: a.jahre[2028].gewinn - b.jahre[2028].gewinn };
}

export function setzeEingriff(sz: Szenario, pos: Position, monat: string, e: Eingriff | null): Szenario {
  const zellen = { ...sz.werte[pos] };
  if (e) zellen[monat] = e;
  else delete zellen[monat];
  return { ...sz, werte: { ...sz.werte, [pos]: zellen } };
}

/** Wie viel eines Dazukaufs als Umsatz ins Kaufjahr, ins Folgejahr und später fällt. */
export function umsatzVerteilung(d: Dazukauf, faktor: number): { y2027: number; y2028: number; spaeter: number } {
  const out = { y2027: 0, y2028: 0, spaeter: 0 };
  const start = MONATE.indexOf(d.monat);
  if (start < 0) return out;
  VERKAUFSKURVE.forEach((anteil, k) => {
    const v = d.betrag * faktor * anteil;
    const i = start + k;
    if (i < 12) out.y2027 += v;
    else if (i < 24) out.y2028 += v;
    else out.spaeter += v;
  });
  return out;
}

// ---------------------------------------------------------------- Budget des laufenden Monats

export interface Budget {
  status: "gruen" | "gelb" | "rot";
  /** Noch frei in diesem Monat (nie negativ). */
  frei: number;
  /** Laut Plan und eigenen Eingriffen in diesem Monat vorgesehener Einkauf. */
  geplant: number;
  /** Anteil des Monats an der Luft bis zur Gewinngrenze (negativ: es fehlt). */
  luft: number;
  ist: number;
  monat: string;
}

/**
 * Noch frei = geplanter Einkauf des Monats + Anteil an der Luft bis zur Grenze − schon gekauft. Die Luft ist vorsichtig gerechnet:
 * zusätzliche Ware bringt im selben Jahr keinen Umsatz, sie kostet nur (abzüglich Umsatzsteuer-Entlastung), gleichmäßig auf die restlichen Monate.
 */
export function einkaufBudget(g: Grundlage, erg: Ergebnis, grenze: number, ist: number): Budget {
  const i = Math.max(0, MONATE.indexOf(g.heuteMonat));
  const m = erg.monate[i];
  const jahr = g.monate[i].jahr;
  const gewinn = erg.jahre[jahr].gewinn;
  const kosten = 1 + zahllast(0, 1, 0, 0, { ...g.settings, entnahme: 0, vstWE: 0 });
  const rest = 12 - (i % 12);
  const luft = (gewinn - grenze) / kosten / rest;
  const geplant = m.wert.nachkauf + m.wert.ygo + m.wert.pm + m.dazu;
  const frei = geplant + luft - ist;
  const status = gewinn < grenze ? "rot" : frei <= 0 ? "gelb" : "gruen";
  return { status, frei: status === "rot" ? 0 : Math.max(0, frei), geplant, luft, ist, monat: MONATE[i] };
}

// ---------------------------------------------------------------- Übernahme in den Forecast

export interface UebernahmeEingabe {
  euer: EuerMonat[];
  settings: Settings;
  adjustments: Adjustment[];
  faktoren: Factors;
  now: Date;
}

export const ohneSpielwiese = (adj: Adjustment[]) => adj.filter((a) => a.tag !== TAG);

/**
 * Anpassungen (tag "spielwiese"), die die Abweichungen ins Modell bringen; frühere werden ersetzt, andere bleiben. Erst der Umsatz
 * (2028 baut auf 2027 auf), dann je Kostenposten nur noch der Rest, den das Modell nicht schon selbst über die Quoten nachzieht.
 */
export function uebernahme({ euer, settings, adjustments, faktoren, now }: UebernahmeEingabe, g: Grundlage, erg: Ergebnis): Adjustment[] {
  const liste = [...ohneSpielwiese(adjustments)];
  const lauf = () => buildModel(euer, settings, liste, faktoren, now);
  /** Anteil des Monats, auf den eine Anpassung noch wirkt. */
  const rest = (y: number, m: number) => {
    const e = euer.find((x) => x.jahr === y && x.monat === m);
    return e ? 1 - (istAnteil(e, now) ?? 0) : 1;
  };
  const fuege = (jahr: Jahr, posten: Posten, ziel: (i: number) => number, ist: (r: Row) => number, model: ReturnType<typeof lauf>) => {
    g.monate.forEach((basis, i) => {
      if (basis.jahr !== jahr || basis.fest) return;
      const m = i % 12;
      const f = rest(jahr, m);
      const diff = ziel(i) - ist(model.rows[jahr][m]);
      if (f < 0.001 || Math.abs(diff) < 0.005) return;
      liste.push({ on: true, tag: TAG, t: posten, mode: "abs", v: r2(diff / f), from: basis.monat, to: basis.monat, note: "Aus der Spielwiese übernommen" });
    });
  };
  for (const jahr of JAHRE) fuege(jahr, "Umsatz", (i) => g.monate[i].U + erg.monate[i].dU, (r) => r.U, lauf());
  const mitUmsatz = lauf();
  for (const jahr of JAHRE) {
    fuege(jahr, "Wareneinkauf", (i) => g.monate[i].WE + erg.monate[i].dWE, (r) => r.WE, mitUmsatz);
    fuege(jahr, "Gebühren/Übrige", (i) => g.monate[i].Z + erg.monate[i].dZ, (r) => r.Z, mitUmsatz);
    fuege(jahr, "Fixkosten", (i) => g.monate[i].R + erg.monate[i].dR + erg.monate[i].aufwand, (r) => r.R, mitUmsatz);
  }
  return liste;
}

export function vergleichVorherNachher(e: UebernahmeEingabe, neu: Adjustment[]): Record<Jahr, { vorher: { U: number; En: number }; nachher: { U: number; En: number } }> {
  const a = buildModel(e.euer, e.settings, e.adjustments, e.faktoren, e.now);
  const b = buildModel(e.euer, e.settings, neu, e.faktoren, e.now);
  const t = (r: Row[]) => {
    const { U, En } = totals(r);
    return { U, En };
  };
  return { 2027: { vorher: t(a.rows[2027]), nachher: t(b.rows[2027]) }, 2028: { vorher: t(a.rows[2028]), nachher: t(b.rows[2028]) } };
}

// ---------------------------------------------------------------- Speicher

export interface Speicher {
  aktiv: Szenario;
  gespeichert: { name: string; szenario: Szenario }[];
}

const istMonat = (v: unknown): v is string => typeof v === "string" && MONATE.includes(v);
const istZahl = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const liste = (v: unknown) => (Array.isArray(v) ? v.slice(0, 100).map(obj) : []);
const GRENZE = 10_000_000;

export function pruefeSzenario(roh: unknown): Szenario {
  const r = obj(roh);
  const out = leeresSzenario();
  for (const pos of POSITIONEN) {
    for (const [monat, e] of Object.entries(obj(obj(r.werte)[pos]))) {
      const { art, v } = obj(e);
      if (istMonat(monat) && (art === "wert" || art === "plus") && istZahl(v, -GRENZE, GRENZE)) (out.werte[pos] ??= {})[monat] = { art, v };
    }
  }
  for (const d of liste(r.dazu)) {
    if (istMonat(d.monat) && FAKTOR_KEYS.includes(d.art as FaktorKey) && d.art !== "einzel" && istZahl(d.betrag, 0, GRENZE)) out.dazu.push({ id: String(d.id), monat: d.monat, art: d.art as DisplayArt, betrag: d.betrag });
  }
  for (const a of liste(r.anschaffungen)) {
    if (istMonat(a.monat) && ANSCHAFFUNG_ARTEN.includes(a.art as AnschaffungArt) && istZahl(a.brutto, 0, GRENZE) && istZahl(a.anteil, 0, 100)) {
      out.anschaffungen.push({ id: String(a.id), name: String(a.name ?? "").slice(0, 80), brutto: a.brutto, monat: a.monat, anteil: a.anteil, art: a.art as AnschaffungArt, jahre: istZahl(a.jahre, 1, 50) ? Math.round(a.jahre) : 3 });
    }
  }
  for (const k of FAKTOR_KEYS) {
    const v = obj(r.faktoren)[k];
    if (istZahl(v, 0, 10)) out.faktoren[k] = v;
  }
  for (const [j, v] of Object.entries(obj(r.grenzen))) if (/^\d{4}$/.test(j) && istZahl(v, -GRENZE, GRENZE)) out.grenzen[j] = v;
  return out;
}

const parse = (roh: string | null): unknown => {
  try {
    return JSON.parse(roh ?? "null");
  } catch {
    return null;
  }
};

/**
 * Alter Stand des Kastens (lec.forecast.wasWaere): Einzelkarten mehr/weniger und geänderte Displays je Set werden zu Monats-Eingriffen.
 * Die alten Umsatzfaktoren werden nicht übernommen (neue Faktoren).
 */
export function ausAlterAnnahme(roh: string | null, heuteMonat: string, sets: KalenderSet[] = SET_KALENDER_2027): Szenario {
  const r = obj(parse(roh));
  let sz = leeresSzenario();
  if (istZahl(r.einzel, -500, 1000) && r.einzel !== 0) {
    const ab = istMonat(r.ab) && r.ab > heuteMonat ? r.ab : heuteMonat;
    const start = Math.max(0, MONATE.indexOf(ab));
    const dauer = istZahl(r.dauer, 1, 12) ? Math.round(r.dauer) : 1;
    for (const m of MONATE.slice(start, start + dauer)) sz = setzeEingriff(sz, "nachkauf", m, { art: "plus", v: r.einzel });
  }
  const plus: Record<string, number> = {};
  for (const s of sets) {
    if (s.status === "gekauft" || s.art === "magic" || s.art === "pokemon") continue;
    const anzahl = obj(r.displays)[s.id] ?? (s.status !== "moeglich" ? r.jeSet : undefined);
    const preis = obj(r.preise)[s.id];
    const delta = (istZahl(anzahl, 0, 99) ? anzahl : s.displays) * (istZahl(preis, 0, 9999) ? preis : s.preis) - s.displays * s.preis;
    if (delta) plus[s.monat] = (plus[s.monat] ?? 0) + delta;
  }
  for (const [m, v] of Object.entries(plus)) if (MONATE.includes(m)) sz = setzeEingriff(sz, "ygo", m, { art: "plus", v });
  return sz;
}

export function liesSpeicher(roh: string | null, alt: string | null, heuteMonat: string): Speicher {
  if (roh === null) return { aktiv: ausAlterAnnahme(alt, heuteMonat), gespeichert: [] };
  const r = obj(parse(roh));
  return {
    aktiv: pruefeSzenario(r.aktiv),
    gespeichert: liste(r.gespeichert).map((x) => ({ name: String(x.name ?? "").slice(0, 60), szenario: pruefeSzenario(x.szenario) })).filter((x) => x.name),
  };
}
