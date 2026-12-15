/**
 * Schritt-Regel für den Anzeigensatz je Angebot (Chris, 05.12.2026): Basis-Anzeigen kosten nur beim Verkauf, der Satz wandert in Schritten
 * von +1 oder -1 Prozentpunkt, je nachdem, ob mehr Werbung etwas bringt. Maximum 15 % (Chris, 12.12.2026: LEC darf überall bis 15 % setzen), Minimum 2 % (eBay-Untergrenze). Nie pausieren:
 * ein Angebot ohne Verkauf bleibt in der Werbung, denn es kostet nichts. Reine Funktion ohne Datenbank (Laden in `load.ts`).
 */

/** Höchstsatz (Chris, 12.12.2026: bis 15 %; 10 % war nur der bisherige Rahmen). */
export const RATE_MAX = 15;
/** Höchstsatz von Hand (Chris, 15.12.2026: für Ladenhüter bis 20 %, „lieber 10 % mehr Werbung als 20 % Rabatt“). Die Regeln bleiben bei RATE_MAX. */
export const HAND_RATE_MAX = 20;
/** Mindestsatz (eBay-Untergrenze). */
export const RATE_MIN = 2;
/** Startsatz für alle aktiven Angebote, solange kein Satz gesetzt ist (heutiger Deckel). */
export const RATE_START = 9;
/** Schrittweite in Prozentpunkten. */
export const RATE_STEP = 1;
/** Die Anzeigengebühr darf höchstens so viel vom DB II vor Anzeigen auffressen. */
export const CAP_DB_SHARE = 0.35;
/** Ein Angebot wird frühestens so viele Tage nach seiner letzten Änderung bewertet. */
export const MIN_DAYS_BETWEEN_CHANGES = 14;
/** Sichtbarkeit fehlt, wenn die Anzeigen-Impressionen je Tag um mindestens so viel unter dem Stand vor der letzten Änderung liegen. */
export const IMPRESSION_DROP = 0.3;
/** Läuft gut: mindestens so viele Verkäufe (Anzeige plus organisch) je 30 Tage. */
export const GOOD_SALES_PER_30D = 2;
/** Rückschritt, wenn das Tempo (Stück je Tag) nach einem -1 um mindestens so viel gegenüber der Periode davor fiel. */
export const TEMPO_DROP = 0.25;
/** Nach einem Rückschritt ist der Satz so viele Tage als Sweetspot gesperrt (kein weiteres -1). */
export const SWEET_LOCK_DAYS = 60;
/** Anfang des Grundes bei einem Rückschritt; die Ladefunktion erkennt daran die Sweetspot-Sperre. */
export const SWEET_REASON = "unter dem Sweetspot";
/** Bremse: Gesamttempo der Anzeigenverkäufe (Stück je Tag) der Basis, gemessen im Test vom 02.12.2026. */
export const BASE_AD_TEMPO = 7.4;
/** Unter diesem Anteil des Basistempos gibt es keine -1-Schritte außer wegen der Obergrenze. */
export const BRAKE_SHARE = 0.9;
/** Obergrenzen der Preisklassen in Euro (<3, 3–6, 6–12, 12–25, ab 25). */
export const PRICE_CLASS_BOUNDS = [3, 6, 12, 25];

export type StepAction = "+1" | "-1" | "halten" | "warten";

export interface StepResult {
  action: StepAction;
  /** Satz in Prozent (eine Nachkommastelle); bei halten/warten der heutige. */
  newRate: number;
  reason: string;
}

/** Kennzahlen eines Angebots in einem Berichtszeitraum. */
export interface PeriodStats {
  /** Länge in Tagen (Start und Ende zählen mit). */
  days: number;
  adImpressions: number;
  adSold: number;
  organicSold: number;
  /** Erster Tag des Berichts (JJJJ-MM-TT). */
  periodStart: string;
}

export interface StepInput {
  /** Heute (JJJJ-MM-TT, Berliner Tag). */
  today: string;
  /** Heutiger Satz in Prozent. */
  rate: number;
  /** Seit wann der Satz gilt (JJJJ-MM-TT); null = Startsatz ohne Datum (jeder Bericht zählt, keine Wartezeit). */
  rateSince: string | null;
  /** Satz vor der letzten Änderung (null = keine Änderung bekannt). */
  prevRate: number | null;
  /** Bis wann der Satz als Sweetspot gesperrt ist (JJJJ-MM-TT). */
  sweetLockUntil: string | null;
  /** Angebot aktiv und mit Bestand? */
  active: boolean;
  stock: number | null;
  /** DB II vor Anzeigen je Stück (netto, nach Umsatzsteuer) und Verkaufspreis BRUTTO (die Gebühr wird auf den Bruttopreis berechnet); null = EK fehlt. */
  dbBeforeAds: number | null;
  price: number | null;
  /** Läuft ein Test mit diesem Angebot? Dann in Ruhe lassen. */
  inTest: boolean;
  /** Daten aus dem neuesten Bericht, dessen Zeitraum ab `rateSince` beginnt; null = noch keiner. */
  current: PeriodStats | null;
  /** Stand vor der letzten Änderung (Bericht, der vor der Änderung endete); null = keiner. */
  before: PeriodStats | null;
  /** Unteres Viertel der Anzeigen-Impressionen je Tag in der Preisklasse des Angebots (siehe `lowerQuartileByClass`); null = unbekannt. */
  lowQuartileImpressions: number | null;
  /** Gesamttempo der Anzeigenverkäufe im letzten Bericht (Stück je Tag); null = unbekannt. */
  totalAdTempo: number | null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const floor1 = (n: number) => Math.floor(n * 10 + 1e-9) / 10;

/** Tage zwischen zwei Kalendertagen (b minus a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86_400_000);
}

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;

/** Preisklasse 0..4 (<3, 3–6, 6–12, 12–25, ab 25 €). */
export function priceClass(price: number): number {
  const i = PRICE_CLASS_BOUNDS.findIndex((b) => price < b);
  return i < 0 ? PRICE_CLASS_BOUNDS.length : i;
}

export const PRICE_CLASS_LABELS = ["unter 3 €", "3 bis 6 €", "6 bis 12 €", "12 bis 25 €", "ab 25 €"];

/**
 * Obergrenze des Satzes: Die Gebühr (Satz × Verkaufspreis BRUTTO, so berechnet eBay sie) darf höchstens 35 % des DB II vor Anzeigen je Stück
 * auffressen, also Satz ≤ 0,35 × DB ÷ Bruttopreis, zwischen 2 und 15 %. Beispiel: 4,99 €, DB 1,20 € → 8,4 % (mit dem Nettopreis hätte
 * es 10,0 % ergeben, die Gebühr hätte 41,6 % des DB gefressen). Ohne bekannten DB (EK fehlt) gilt der Höchstsatz.
 */
export function adCap(dbBeforeAds: number | null, price: number | null): number {
  if (dbBeforeAds === null || price === null || !(price > 0)) return RATE_MAX;
  const raw = floor1(((CAP_DB_SHARE * dbBeforeAds) / price) * 100);
  return Math.min(RATE_MAX, Math.max(RATE_MIN, raw));
}

/** Unteres Viertel (25. Perzentil) der Anzeigen-Impressionen je Tag, je Preisklasse. */
export function lowerQuartileByClass(items: { price: number; impressionsPerDay: number }[]): (number | null)[] {
  const buckets: number[][] = PRICE_CLASS_LABELS.map(() => []);
  for (const it of items) buckets[priceClass(it.price)].push(it.impressionsPerDay);
  return buckets.map((b) => {
    if (b.length < 4) return null;
    const s = [...b].sort((x, y) => x - y);
    return s[Math.floor((s.length - 1) * 0.25)];
  });
}

const sold = (p: PeriodStats) => p.adSold + p.organicSold;
const tempo = (p: PeriodStats) => sold(p) / Math.max(1, p.days);
const impPerDay = (p: PeriodStats) => p.adImpressions / Math.max(1, p.days);

export function decideStep(i: StepInput): StepResult {
  const hold = (reason: string): StepResult => ({ action: "halten", newRate: i.rate, reason });
  const wait = (reason: string): StepResult => ({ action: "warten", newRate: i.rate, reason });

  if (i.inTest) return hold("Test läuft, Satz bleibt");
  if (!i.active || !(i.stock !== null && i.stock > 0)) return hold(!i.active ? "Angebot nicht aktiv" : "kein Bestand");

  const cap = adCap(i.dbBeforeAds, i.price);
  // Obergrenze: gilt sofort, ohne auf einen Bericht zu warten (reine Rechnung aus dem DB).
  if (i.rate > cap + 1e-9) {
    if (i.rate <= RATE_MIN) return hold("Mindestsatz erreicht");
    return { action: "-1", newRate: Math.max(RATE_MIN, round1(i.rate - RATE_STEP)), reason: `Satz frisst zu viel DB (Obergrenze ${cap.toFixed(1).replace(".", ",")} %)` };
  }

  if (i.rateSince !== null) {
    const age = daysBetween(i.rateSince, i.today);
    if (age < MIN_DAYS_BETWEEN_CHANGES) return wait(`Satz gilt erst seit ${dmy(i.rateSince)}, frühestens nach ${MIN_DAYS_BETWEEN_CHANGES} Tagen bewerten`);
  }
  const cur = i.current;
  if (!cur) return wait(i.rateSince ? `Bericht ab ${dmy(i.rateSince)} nötig` : "Bericht nötig");

  const lastStep: "+" | "-" | null = i.prevRate === null ? null : i.rate > i.prevRate + 1e-9 ? "+" : i.rate < i.prevRate - 1e-9 ? "-" : null;
  const locked = i.sweetLockUntil !== null && i.sweetLockUntil >= i.today;
  // Nur ein voller Punkt nach oben (Regel: nie andere Schritte als ±1): passt er nicht mehr unter Obergrenze und Höchstsatz, bleibt der Satz.
  const canUp = i.rate + RATE_STEP <= Math.min(RATE_MAX, cap) + 1e-9;
  const up = (reason: string): StepResult => ({ action: "+1", newRate: round1(i.rate + RATE_STEP), reason });

  // Rückschritt: der letzte Schritt war ein -1 und das Tempo fiel spürbar.
  if (lastStep === "-" && i.before && tempo(i.before) > 0 && tempo(cur) <= tempo(i.before) * (1 - TEMPO_DROP) + 1e-12) {
    if (canUp) return up(`${SWEET_REASON}: Tempo fiel nach dem Senken`);
    return hold("Tempo fiel nach dem Senken, Satz liegt schon an der Obergrenze");
  }

  const noSale = sold(cur) === 0;
  // Sichtbarkeit fehlt: kein Verkauf UND (Impressions je Tag deutlich unter dem Stand davor ODER im unteren Viertel der Preisklasse).
  if (noSale) {
    const droppedImp = !!i.before && impPerDay(i.before) > 0 && impPerDay(cur) <= impPerDay(i.before) * (1 - IMPRESSION_DROP) + 1e-12;
    const lowInClass = i.lowQuartileImpressions !== null && impPerDay(cur) <= i.lowQuartileImpressions + 1e-12;
    if (droppedImp || lowInClass) {
      if (canUp) return up("mehr Sichtbarkeit, kostet nur bei Verkauf");
      return hold("Sichtbarkeit fehlt, Satz liegt schon an der Obergrenze");
    }
    return hold("kein Verkauf, Sichtbarkeit in Ordnung");
  }

  // Läuft gut: Sweetspot suchen, probeweise einen Punkt weniger.
  const per30 = (sold(cur) / Math.max(1, cur.days)) * 30;
  if (per30 >= GOOD_SALES_PER_30D - 1e-9) {
    if (i.rate <= RATE_MIN + 1e-9) return hold("läuft gut, Mindestsatz erreicht");
    if (locked) return hold(`Sweetspot gesperrt bis ${dmy(i.sweetLockUntil as string)}`);
    if (i.totalAdTempo !== null && i.totalAdTempo < BASE_AD_TEMPO * BRAKE_SHARE) return hold("Bremse: Gesamttempo der Anzeigenverkäufe unter 90 % der Basis");
    return { action: "-1", newRate: Math.max(RATE_MIN, round1(i.rate - RATE_STEP)), reason: "Sweetspot suchen" };
  }
  return hold("läuft ordentlich, Satz bleibt");
}
