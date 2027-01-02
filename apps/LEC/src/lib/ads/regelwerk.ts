import { adCap, BASE_AD_TEMPO, BRAKE_SHARE, daysBetween, MIN_DAYS_BETWEEN_CHANGES, RATE_MAX, RATE_MIN, SWEET_LOCK_DAYS, SWEET_REASON } from "./step";
import { dayKey } from "../orders/days";
import { abverkaufMindestsatz } from "./abverkaufMindestsatz";
import type { RateEntry } from "./rates";

/**
 * Regelwerk „Traffic gegen Ersparnis“ (Chris, 12.12.2026, docs/enterich-cards/ANZEIGENSATZ_JE_ARTIKEL_KONZEPT_12_12.md, Abschnitt 3a).
 * Der Anzeigensatz je Artikel hängt vom Traffic ab, den er sowieso schon bekommt (seit 18.12.2026 organischer Anteil der Impressions und Verkaufstempo, Rückweg: organischer Anteil der Verkäufe), und von der Beobachtung,
 * wie stark der Verkauf sinkt gegen das gesparte Geld. Reine Funktionen ohne Datenbank (Laden in `regelwerkLoad.ts`).
 *
 * Takt: nur montags in Runden, je Artikel höchstens ein Schritt je 14 Tage, Schritt 3 bis 5 Punkte (seit 31.12.2026, vorher 1 bis 2); Bewertung nach 2 vollen Wochen gegen die 2 Wochen davor,
 * jeweils bereinigt um die unveränderten Artikel derselben Spanne; Netto = Ersparnis − Verlust in € je Woche.
 */

/** Erste echte Runde (Montag). Vorher (und an jedem Nicht-Montag) liefert `planeRunde` nur eine Vorschau. Chris, 12.12.: der 11-%-Test darf unterbrochen werden. */
export const REGELWERK_AB = "2026-12-14";
/** Satzrahmen des Regelwerks: 2 bis 15 % (Chris, 12.12.2026). */
export const REGEL_MIN = RATE_MIN;
export const REGEL_MAX = RATE_MAX;
/** Eine Runde rührt einen Artikel höchstens alle so viele Tage an. */
export const REGEL_MIN_TAGE = MIN_DAYS_BETWEEN_CHANGES;
/** Ladenhüter (über 180 Tage ohne Verkauf): so viele Tage zwischen zwei Schritten (Chris 31.12.2026). */
export const REGEL_MIN_TAGE_LADENHUETER = 7;
/** Schrittweite (Chris 31.12.2026: „wöchentlich anpassen, dann 3 bis 5 Punkte“): 3 Punkte, 5 Punkte, wenn der Satz mindestens `REGEL_WEIT` Punkte über (bzw. unter) der Zielspanne liegt. Nie über den Rand der Zielspanne hinaus. */
export const REGEL_SCHRITT = 3;
export const REGEL_SCHRITT_GROSS = 5;
export const REGEL_WEIT = 6;
const schrittFuer = (abstand: number): number => (abstand >= REGEL_WEIT ? REGEL_SCHRITT_GROSS : REGEL_SCHRITT);
/** Nach „zurück“ ist der Satz so viele Tage als Sweetspot gegen weitere Senkungen gesperrt. */
export const REGEL_SWEET_TAGE = SWEET_LOCK_DAYS;
/** Anfang des Grundes bei „zurück“ (daran erkennen die Sperre und die Bewertung den Eintrag). */
export const REGEL_ZURUECK = "zurück";
/** Anfang der Chargen-Nummer einer Runde. */
export const RUNDE_PREFIX = "runde-";
/** Ab so vielen Verkäufen je 30 Tage zählt ein Artikel als „verkauft regelmäßig“. */
export const REGEL_LAEUFT_JE_30 = 1;
/** Ladenhüter im Sinne des Regelwerks: so viele Tage ohne Verkauf. */
export const REGEL_LADENHUETER_TAGE = 180;
/** Einbruch, ab dem eine Senkung als gescheitert gilt (bereinigt um die Vergleichsgruppe): Impressions UND Stück. */
export const BEWERTUNG_IMPRESSIONEN_EINBRUCH = 0.3;
export const BEWERTUNG_STUECK_EINBRUCH = 0.25;
/** Eine Vergleichsgruppe mit weniger Stück in den 2 Wochen davor ist zu dünn: Verhältnis 1 (keine Bereinigung). */
export const VERGLEICH_MIN_STUECK = 10;

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const dm = (key: string) => `${key.slice(8, 10)}.${key.slice(5, 7)}.`;
const signed = (n: number, d = 2) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${nf(Math.abs(n), d)}`;
const addDays = (key: string, n: number): string => new Date(Date.parse(`${key}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Ist der Tag (YYYY-MM-DD) ein Montag? */
export const istMontag = (key: string): boolean => new Date(`${key}T12:00:00Z`).getUTCDay() === 1;

/** Der nächste Montag ab `key` (heute eingeschlossen), mindestens aber `REGELWERK_AB`. */
export function naechsteRunde(key: string): string {
  let d = key < REGELWERK_AB ? REGELWERK_AB : key;
  while (!istMontag(d)) d = addDays(d, 1);
  return d;
}

// ---------- Zielspanne ----------

export type Stufe = "selbstlaeufer" | "laeufer" | "normal" | "schwach" | "ladenhueter";

export interface StufeInfo {
  stufe: Stufe;
  label: string;
  /** Spanne laut Tabelle (vor der DB-Obergrenze). */
  spanne: { min: number; max: number };
}

/**
 * Grundgröße der Einstufung (Chris, 18.12.2026, Karte „Auf Impressions und Tempo umbauen“):
 *  - `impressionen` (Vorgabe): organischer Anteil der Impressions (organisch / (organisch + Anzeige), 90 Tage) plus Verkaufstempo (Stück je 30 Tage, organisch und Anzeige zusammen).
 *  - `verkaeufe` (Rückweg): die alte Stufung nach dem organischen Anteil der VERKÄUFE.
 * Grund des Umbaus: eBay rechnet jeden Verkauf bis 30 Tage nach einem Anzeigenklick der Anzeige zu; gemessen 09.11.–13.12.2026 sind 90,8 % aller
 * Verkäufe „Anzeige“ (20 % davon in Wochen ohne Anzeigenklick auf den Artikel), der organische Verkaufsanteil war daher kaum aussagefähig.
 */
export type Grundgroesse = "impressionen" | "verkaeufe";
export const GRUNDGROESSE_VORGABE: Grundgroesse = "impressionen";
/** Schlüssel in `AppSetting`; fehlt er oder steht dort etwas anderes als „verkaeufe“, gilt die Vorgabe. */
export const GRUNDGROESSE_KEY = "ads.regelwerk.grundgroesse";
export const grundgroesseAus = (wert: string | null | undefined): Grundgroesse => (wert === "verkaeufe" ? "verkaeufe" : GRUNDGROESSE_VORGABE);

/**
 * Schwellen der neuen Stufung, aus der echten Verteilung vom 18.12.2026 abgeleitet (1.178 aktive Angebote mit Bestand, Traffic-Bericht 19.09.–17.12.):
 *  - Verkaufstempo der 39 regelmäßigen Verkäufer (mindestens 1 Stück je 30 Tage): Median 1,33, oberes Viertel ab 1,67 Stück je 30 Tage.
 *    TEMPO_HOCH = 1,67 (5 Stück in 90 Tagen, oberes Viertel), TEMPO_MITTEL = 1,33 (4 Stück in 90 Tagen, Median).
 *  - Organischer Impression-Anteil: nur bei 34 von 1.178 Angeboten überhaupt größer als 0 (eBay meldet fast keine organischen Impressions); bei diesen
 *    unteres Viertel 0,16, Median 0,32, oberes Viertel 0,54. IMPRESSION_HOCH = 0,50 (oberes Viertel, gerundet), IMPRESSION_MITTEL = 0,16 (unteres Viertel).
 * Punkte: Tempo hoch 2, mittel 1; Impression-Anteil hoch 2, mittel 1. Ab 2 Punkten „selbstlaeufer“, ab 1 Punkt „laeufer“, sonst „normal“.
 * Nur Artikel mit regelmäßigem Verkauf (REGEL_LAEUFT_JE_30) werden so eingestuft, wie bisher.
 */
export const TEMPO_HOCH = 5 / 3;
export const TEMPO_MITTEL = 4 / 3;
export const IMPRESSION_HOCH = 0.5;
export const IMPRESSION_MITTEL = 0.16;
export const PUNKTE_SELBSTLAEUFER = 2;
export const PUNKTE_LAEUFER = 1;

export const STUFEN_NEU: Record<Stufe, string> = {
  selbstlaeufer: "Renner: hohes Tempo oder viel organische Impressions",
  laeufer: "läuft: Tempo über dem Median oder organische Impressions",
  normal: "überwiegend über Anzeigen / normale Sichtbarkeit",
  schwach: "verkauft kaum, Impressions im unteren Viertel",
  ladenhueter: "über 180 Tage ohne Verkauf",
};
export const stufenLabel = (stufe: Stufe, grund: Grundgroesse): string => (grund === "verkaeufe" ? STUFEN[stufe].label : STUFEN_NEU[stufe]);

export const STUFEN: Record<Stufe, StufeInfo> = {
  selbstlaeufer: { stufe: "selbstlaeufer", label: "verkauft sich überwiegend von selbst (organisch ≥ 50 %)", spanne: { min: 4, max: 6 } },
  laeufer: { stufe: "laeufer", label: "organisch 25 bis 50 %", spanne: { min: 6, max: 8 } },
  normal: { stufe: "normal", label: "überwiegend über Anzeigen / normale Sichtbarkeit", spanne: { min: 8, max: 10 } },
  schwach: { stufe: "schwach", label: "verkauft kaum, Impressions im unteren Viertel", spanne: { min: 10, max: 13 } },
  ladenhueter: { stufe: "ladenhueter", label: "über 180 Tage ohne Verkauf", spanne: { min: 13, max: 15 } },
};

/** Was das Regelwerk je Artikel an Daten braucht (alles aus der Datenbank, siehe `regelwerkLoad.ts`). */
export interface RegelArtikel {
  articleId: string;
  name: string;
  itemId: string;
  active: boolean;
  stock: number | null;
  /** Verkaufspreis BRUTTO und DB II vor Anzeigen je Stück (netto); null = EK fehlt. */
  price: number | null;
  dbBeforeAds: number | null;
  /** 90-Tage-Zahlen aus der eBay-API; null = kein Bericht. */
  organicSold: number | null;
  adSold: number | null;
  organicImpressions: number | null;
  adImpressions: number | null;
  /** Länge des Berichtszeitraums in Tagen (Standard 90). */
  trafficDays: number | null;
  /** Unteres Viertel der Impressions je Tag in der Preisklasse; null = unbekannt. */
  lowQuartileImpressions: number | null;
  /** Tage seit dem letzten Verkauf; null = nie verkauft. */
  daysSinceSale: number | null;
  /** Geschätztes Mindestalter des Angebots in Tagen; null = unbekannt. */
  listedDays: number | null;
  inTest: boolean;
  /** Stück je Angebot (1 = Einzelkarte, 3 = 3er-Pack); fehlt = 1. */
  packQty?: number;
}

export interface Zielspanne {
  stufe: Stufe;
  label: string;
  /** Grundgröße, nach der eingestuft wurde. */
  grundgroesse: Grundgroesse;
  /** Organischer Anteil (0 bis 1): bei `verkaeufe` der Verkäufe, bei `impressionen` der Impressions; null, wenn nicht aussagekräftig. */
  organischerAnteil: number | null;
  verkaufJe30: number | null;
  /** Spanne laut Tabelle. */
  tabelle: { min: number; max: number };
  /** Obergrenze: Anzeige frisst höchstens 35 % des DB II vor Anzeigen (`adCap`), höchstens 15 %. */
  obergrenze: number;
  /** Zielspanne nach der Obergrenze. */
  min: number;
  max: number;
  /** Marge trägt die Spanne (Obergrenze erreicht die Untergrenze der Tabellenspanne und DB bekannt). */
  margeTraegt: boolean;
  /** Es fehlen die Zahlen (kein Bericht): keine Einstufung. */
  ohneZahlen: boolean;
}

/**
 * Obergrenze nach Tagen ohne Verkauf und Preis (Chris 31.12.2026, ersetzt die Preisstaffel 13/11 % für teure Ladenhüter vom 12.12.):
 *  - unter 30 €: über 365 Tage nicht verkauft bis 20 % (Zielspanne 15 bis 20), über 180 Tage bis 15 % (13 bis 15), sonst höchstens `NORMAL_MAX` (13 %, Annahme, damit die 15 % den Ladenhütern gehören),
 *  - 30 bis 50 €: unter 180 Tagen höchstens 9 %, danach wie oben 15 bzw. 20 %,
 *  - über 50 bis 100 €: höchstens 9 %, ab 180 Tagen ohne Verkauf 10 %,
 *  - über 100 €: immer höchstens 8 %, egal wie lange nicht verkauft.
 * Preisgrenzen gelten für den Angebotspreis. Nie verkaufte Karten zählen ab dem Einstelldatum; wird eine Karte verkauft, fällt sie von selbst in die normale Regel zurück.
 */
export const LADENHUETER_JAHR_TAGE = 365;
export const LADENHUETER_MAX = 15;
export const LADENHUETER_JAHR_MAX = 20;
export const NORMAL_MAX = 13;
export const TEUER_AB = 30;
export const SEHR_TEUER_AB = 50;
export const GANZ_TEUER_AB = 100;
export const TEUER_MAX = 9;
export const SEHR_TEUER_LADENHUETER_MAX = 10;
export const GANZ_TEUER_MAX = 8;
/**
 * Günstige Karten (Chris 02.01.2027): Angebote unter `GUENSTIG_UNTER` € (Standardpreis 4,99 €) gehen nach `GUENSTIG_TAGE` Tagen ohne Verkauf auf 20 % Anzeige,
 * der Preis bleibt 4,99 €. Die Anzeige kostet nur beim Verkauf: bei 4,99 € bleiben als Einzelbrief ohne EK ca. 1,83 € (Gebührenaktion) bzw. 1,25 € (normale Gebühren).
 * Erst nach 180 Tagen ohne Verkauf schlägt LEC 3,99 € vor (Preis löst Chris aus).
 */
export const GUENSTIG_UNTER = 5;
export const GUENSTIG_TAGE = 90;
export const GUENSTIG_MAX = 20;
export const istGuenstigLange = (price: number | null, tageOhneVerkauf: number | null): boolean =>
  price !== null && price < GUENSTIG_UNTER && tageOhneVerkauf !== null && tageOhneVerkauf > GUENSTIG_TAGE;
export function ladenhueterDeckel(price: number | null, tageOhneVerkauf: number | null): number {
  if (istGuenstigLange(price, tageOhneVerkauf)) return GUENSTIG_MAX;
  const t = tageOhneVerkauf ?? 0;
  const lade = t > REGEL_LADENHUETER_TAGE;
  if (price !== null && price > GANZ_TEUER_AB) return GANZ_TEUER_MAX;
  if (price !== null && price > SEHR_TEUER_AB) return lade ? SEHR_TEUER_LADENHUETER_MAX : TEUER_MAX;
  if (price !== null && price >= TEUER_AB && !lade) return TEUER_MAX;
  return t > LADENHUETER_JAHR_TAGE ? LADENHUETER_JAHR_MAX : lade ? LADENHUETER_MAX : NORMAL_MAX;
}
/** Tage ohne Verkauf: seit dem letzten Verkauf, sonst (nie verkauft) seit dem Einstellen ab `GUENSTIG_TAGE`; null = unbekannt oder noch jung. */
export function tageOhneVerkauf(a: Pick<RegelArtikel, "daysSinceSale" | "listedDays">): number | null {
  // Maßgeblich ist das spätere von letztem Verkauf und Einstellen (02.01.2027): ein frisch eingestelltes Angebot zählt ab dem Einstellen, auch wenn der letzte Verkauf Jahre her ist.
  if (a.daysSinceSale !== null && a.listedDays !== null) return Math.min(a.daysSinceSale, a.listedDays);
  return a.daysSinceSale ?? (a.listedDays !== null && a.listedDays > GUENSTIG_TAGE ? a.listedDays : null);
}

/** Verkäufe je 30 Tage aus dem 90-Tage-Bericht (organisch + Anzeige). */
function verkaufJe30(a: RegelArtikel): number | null {
  if (a.organicSold === null && a.adSold === null) return null;
  const days = Math.max(1, a.trafficDays ?? 90);
  return (((a.organicSold ?? 0) + (a.adSold ?? 0)) / days) * 30;
}

/**
 * Zielspanne eines Artikels aus Traffic und Verkaufstempo (Tabelle Abschnitt 3a; Stufung je nach `Grundgroesse`, Schwellen oben):
 *  - Ladenhüter (über 180 Tage ohne Verkauf, auch nie verkauft bei Alter ab 180 Tagen), Marge trägt es: 13–15 % („bis 15“)
 *  - verkauft mindestens 1× je 30 Tage: Stufe selbstlaeufer → 4–6, laeufer → 6–8, normal → 8–10 (alt: organischer Verkaufsanteil ≥ 50 % / 25–50 % / darunter)
 *  - verkauft kaum: Impressions im unteren Viertel der Preisklasse → 10–13, sonst 8–10
 * Danach wird die Spanne an die Obergrenze (35 % des DB II vor Anzeigen, höchstens 15 %, mindestens 2 %) gedrückt.
 */
export function zielspanne(a: RegelArtikel, grund: Grundgroesse = GRUNDGROESSE_VORGABE): Zielspanne {
  const je30 = verkaufJe30(a);
  const days = Math.max(1, a.trafficDays ?? 90);
  const ohneZahlen = je30 === null;
  const totalSold = (a.organicSold ?? 0) + (a.adSold ?? 0);
  const impPerDay = ((a.organicImpressions ?? 0) + (a.adImpressions ?? 0)) / days;
  const daysNoSale = tageOhneVerkauf(a);

  let stufe: Stufe;
  let anteil: number | null = null;
  const regelmaessig = je30 !== null && je30 >= REGEL_LAEUFT_JE_30 - 1e-9;
  if (regelmaessig) {
    if (grund === "verkaeufe") {
      anteil = totalSold > 0 ? (a.organicSold ?? 0) / totalSold : null;
      stufe = anteil !== null && anteil >= 0.5 ? "selbstlaeufer" : anteil !== null && anteil >= 0.25 ? "laeufer" : "normal";
    } else {
      const impGesamt = (a.organicImpressions ?? 0) + (a.adImpressions ?? 0);
      anteil = impGesamt > 0 ? (a.organicImpressions ?? 0) / impGesamt : null;
      const punkte = (je30 >= TEMPO_HOCH - 1e-9 ? 2 : je30 >= TEMPO_MITTEL - 1e-9 ? 1 : 0) + (anteil !== null && anteil >= IMPRESSION_HOCH - 1e-9 ? 2 : anteil !== null && anteil >= IMPRESSION_MITTEL - 1e-9 ? 1 : 0);
      stufe = punkte >= PUNKTE_SELBSTLAEUFER ? "selbstlaeufer" : punkte >= PUNKTE_LAEUFER ? "laeufer" : "normal";
    }
  } else if ((daysNoSale !== null && daysNoSale > REGEL_LADENHUETER_TAGE) || istGuenstigLange(a.price, daysNoSale)) {
    stufe = "ladenhueter";
  } else if (totalSold === 0 && a.lowQuartileImpressions !== null && impPerDay <= a.lowQuartileImpressions + 1e-12) {
    // „schwach“ nur ohne Verkauf in 90 Tagen: wer 1–2× verkauft hat, ist ein Verkäufer und wird nicht wieder angehoben (Review 12.12.2026).
    stufe = "schwach";
  } else {
    stufe = "normal";
  }
  const info = STUFEN[stufe];
  // Ladenhüter (Chris 12.12./31.12.2026): ohne Deckel beim DB; über 365 Tage ohne Verkauf bis 20 % (Spanne 15–20), über 180 bis 15 %. Alle anderen höchstens NORMAL_MAX.
  const spanneStufe =
    stufe === "ladenhueter" && istGuenstigLange(a.price, daysNoSale)
      ? { min: GUENSTIG_MAX, max: GUENSTIG_MAX }
      : stufe === "ladenhueter" && daysNoSale !== null && daysNoSale > LADENHUETER_JAHR_TAGE
        ? { min: LADENHUETER_MAX, max: LADENHUETER_JAHR_MAX }
        : info.spanne;
  const preisDeckel = ladenhueterDeckel(a.price, daysNoSale);
  const dbDeckel = adCap(a.dbBeforeAds, a.price);
  const obergrenze = stufe === "ladenhueter" ? preisDeckel : Math.min(preisDeckel, dbDeckel);
  const dbBekannt = a.dbBeforeAds !== null && a.price !== null;
  // Ladenhüter: Anheben ist freigegeben, auch ohne EK (Chris 12.12.2026).
  const margeTraegt = stufe === "ladenhueter" || (dbBekannt && dbDeckel >= spanneStufe.min - 1e-9);
  const max = Math.max(REGEL_MIN, Math.min(spanneStufe.max, obergrenze));
  const min = Math.max(REGEL_MIN, Math.min(spanneStufe.min, max));
  return { stufe, label: stufenLabel(stufe, grund), grundgroesse: grund, organischerAnteil: anteil, verkaufJe30: je30 === null ? null : round2(je30), tabelle: spanneStufe, obergrenze, min, max, margeTraegt, ohneZahlen };
}

// ---------- Gesamtbremse ----------

export interface Bremse {
  aktiv: boolean;
  /** Anzeigenverkäufe je Tag in der Vergleichsperiode; null = unbekannt. */
  tempo: number | null;
  basis: number;
}

/** Fällt das Stücktempo aller Anzeigenverkäufe unter 90 % der Vergleichsbasis, gibt es keine Senkungen mehr (Ausnahme: Obergrenze). */
export function gesamtbremse(adSoldJeTag: number | null, basis: number = BASE_AD_TEMPO): Bremse {
  return { aktiv: adSoldJeTag !== null && adSoldJeTag < basis * BRAKE_SHARE, tempo: adSoldJeTag, basis };
}

// ---------- Bewertung ----------

/** Zahlen einer Woche (oder die Summe mehrerer) für Bewertung und Vergleichsgruppe. */
export interface WocheZahlen {
  adImpressions: number;
  adSold: number;
  organicSold: number;
  adRevenue: number;
  adFees: number;
}

export const NULL_WOCHE: WocheZahlen = { adImpressions: 0, adSold: 0, organicSold: 0, adRevenue: 0, adFees: 0 };
export const summe = (l: WocheZahlen[]): WocheZahlen =>
  l.reduce((a, b) => ({ adImpressions: a.adImpressions + b.adImpressions, adSold: a.adSold + b.adSold, organicSold: a.organicSold + b.organicSold, adRevenue: round2(a.adRevenue + b.adRevenue), adFees: round2(a.adFees + b.adFees) }), NULL_WOCHE);
const stueck = (w: WocheZahlen) => w.adSold + w.organicSold;

export interface Aenderung {
  articleId: string;
  /** Satz vorher / nachher in Prozent. */
  von: number;
  nach: number;
  /** Ziel der Änderung ist erreicht (neuer Satz liegt in oder jenseits der Zielspanne). */
  zielErreicht: boolean;
  /** DB II je Stück NACH Anzeigengebühr beim neuen Satz (entgangener Gewinn je fehlendem Stück); null = EK fehlt. */
  dbJeStueck: number | null;
}

/** Summe der unveränderten Artikel derselben Spanne über dieselben zwei Wochen davor und danach. */
export interface Vergleichsgruppe {
  vorher: WocheZahlen;
  nachher: WocheZahlen;
  artikel: number;
}

export type Entscheidung = "weiter" | "halten" | "zurück" | "offen";

export interface Bewertung {
  entscheidung: Entscheidung;
  /** € je Woche. */
  ersparnis: number;
  verlust: number;
  netto: number;
  /** Bereinigte Veränderung (nachher gegen vorher, geteilt durch die der Vergleichsgruppe): Impressions und Stück, in Prozent; null ohne Basis. */
  impressionen: number | null;
  stueckVeraenderung: number | null;
  /** Stück je Woche vorher, erwartet (mit Vergleichsgruppe) und tatsächlich nachher. */
  stueckVorher: number;
  stueckErwartet: number;
  stueckNachher: number;
  grund: string;
}

const ratio = (nach: number, vor: number): number | null => (vor > 0 ? nach / vor : null);

/**
 * Bewertung einer Änderung nach 2 vollen Wochen: `vorher`/`nachher` sind je die 2 Wochen als Liste (Länge 2, fehlt eine, ist die Bewertung „offen“).
 *  - Ersparnis je Woche = (alter − neuer Satz) × Anzeigenumsatz je Woche (nachher)
 *  - Verlust je Woche = (erwartete − tatsächliche Stück) × DB II je Stück; erwartet = Stück vorher × Verhältnis der Vergleichsgruppe (nachher/vorher)
 *  - Netto = Ersparnis − Verlust. Beim Anheben ist die Ersparnis negativ (Mehrgebühr) und der Verlust negativ (Mehr-DB), die Formel bleibt dieselbe.
 * Entscheidung: Netto < 0 oder (Impressions mehr als 30 % UND Stück mehr als 25 % gesunken) → zurück; angehoben ohne Mehrverkauf → zurück;
 * sonst Ziel erreicht → halten, Ziel nicht erreicht → weiter.
 */
/** Unter so vielen erwarteten Stück in den 2 Bewertungswochen entscheiden Verkäufe allein nicht über „zurück“ (Rauschen bei Einzelkarten). */
export const BEWERTUNG_MIN_STUECK = 3;

export function bewerte(a: Aenderung, wochenVorher: WocheZahlen[], wochenNachher: WocheZahlen[], vergleich: Vergleichsgruppe | null): Bewertung {
  const leer = (grund: string): Bewertung => ({ entscheidung: "offen", ersparnis: 0, verlust: 0, netto: 0, impressionen: null, stueckVeraenderung: null, stueckVorher: 0, stueckErwartet: 0, stueckNachher: 0, grund });
  if (wochenVorher.length < 2 || wochenNachher.length < 2) return leer("Zahlen der 2 Wochen davor oder danach fehlen");
  const v = summe(wochenVorher.slice(0, 2));
  const n = summe(wochenNachher.slice(0, 2));
  const gruppeOk = vergleich !== null && stueck(vergleich.vorher) >= VERGLEICH_MIN_STUECK;
  const rStueck = gruppeOk ? (ratio(stueck(vergleich.nachher), stueck(vergleich.vorher)) ?? 1) : 1;
  // Auch die Impressions nur mit einer ausreichend großen Vergleichsgruppe bereinigen (Review 12.12.2026).
  const rImp = gruppeOk && vergleich.vorher.adImpressions > 0 ? (ratio(vergleich.nachher.adImpressions, vergleich.vorher.adImpressions) ?? 1) : 1;

  const erwartet = stueck(v) * rStueck;
  const nachher = stueck(n);
  const db = a.dbJeStueck ?? 0;
  const ersparnis = round2((((a.von - a.nach) / 100) * n.adRevenue) / 2);
  const verlust = round2(((erwartet - nachher) * db) / 2);
  const netto = round2(ersparnis - verlust);

  const stueckVer = erwartet > 0 ? (nachher / erwartet - 1) * 100 : null;
  const impVer = v.adImpressions > 0 ? (n.adImpressions / (v.adImpressions * rImp) - 1) * 100 : null;
  const base: Omit<Bewertung, "entscheidung" | "grund"> = {
    ersparnis,
    verlust,
    netto,
    impressionen: impVer === null ? null : round1(impVer),
    stueckVeraenderung: stueckVer === null ? null : round1(stueckVer),
    stueckVorher: round2(stueck(v) / 2),
    stueckErwartet: round2(erwartet / 2),
    stueckNachher: round2(nachher / 2),
  };
  const nettoTxt = `Netto ${signed(netto)} €/Woche`;
  const einbruch = impVer !== null && stueckVer !== null && impVer < -BEWERTUNG_IMPRESSIONEN_EINBRUCH * 100 && stueckVer < -BEWERTUNG_STUECK_EINBRUCH * 100;
  const angehoben = a.nach > a.von;

  // Wenig Verkauf (Chris' Karten verkaufen oft 1–2× im Monat): unter 3 erwarteten Stück in 2 Wochen entscheidet ein einzelner Verkauf
  // nicht über „zurück“. Dann zählt nur ein klarer Impressions-Einbruch, sonst wird gehalten und weiter beobachtet.
  if (erwartet < BEWERTUNG_MIN_STUECK && nachher < BEWERTUNG_MIN_STUECK) {
    // Angehoben, deutlich mehr gesehen, trotzdem kein Verkauf (Chris 12.12.2026: „wenn die ultra viele Klicks kriegen, aber nicht gekauft
    // werden, … liegt es am Preis oder die Leute sind nicht interessiert … dann kannst du ruhig wieder runterregeln“): zurück.
    if (angehoben && nachher < 1e-9 && impVer !== null && impVer >= BEWERTUNG_IMPRESSIONEN_EINBRUCH * 100)
      return { ...base, entscheidung: "zurück", grund: `angehoben, Impressions ${signed(impVer, 0)} %, aber kein Verkauf: liegt eher am Preis oder Interesse, ${nettoTxt}` };
    if (impVer !== null && impVer < -BEWERTUNG_IMPRESSIONEN_EINBRUCH * 100 && !angehoben)
      return { ...base, entscheidung: "zurück", grund: `wenig Verkauf, aber Impressions ${signed(impVer, 0)} %: Sichtbarkeit bricht ein, ${nettoTxt}` };
    return { ...base, entscheidung: "halten", grund: `zu wenig Verkauf für ein Urteil (${nf(erwartet / 2, 1)} erwartet/Woche), Impressions ${impVer === null ? "unbekannt" : `${signed(impVer, 0)} %`}; weiter beobachten` };
  }
  if (angehoben && nachher <= erwartet + 1e-9) return { ...base, entscheidung: "zurück", grund: `angehoben ohne Mehrverkauf (${nf(nachher / 2, 1)} statt erwartet ${nf(erwartet / 2, 1)} Stück/Woche), ${nettoTxt}` };
  if (einbruch) return { ...base, entscheidung: "zurück", grund: `Impressions ${signed(impVer as number, 0)} % und Stück ${signed(stueckVer as number, 0)} % (bereinigt), ${nettoTxt}` };
  if (netto < -0.005) return { ...base, entscheidung: "zurück", grund: nettoTxt };
  if (a.zielErreicht) return { ...base, entscheidung: "halten", grund: `${nettoTxt}, Zielspanne erreicht` };
  return { ...base, entscheidung: "weiter", grund: `${nettoTxt}, nächster Schritt` };
}

// ---------- Runde ----------

export type RundenAktion = "senken" | "anheben" | "zurück" | "halten" | "warten";

export interface Vorschlag {
  articleId: string;
  name: string;
  itemId: string;
  aktion: RundenAktion;
  rate: number;
  neuerSatz: number;
  /** Schritt in Punkten, mit Vorzeichen (0 bei halten/warten). */
  schritt: number;
  stufe: Stufe;
  ziel: { min: number; max: number };
  organischerAnteil: number | null;
  obergrenze: number;
  grund: string;
}

export interface Runde {
  heute: string;
  /** Datum der Runde (Montag), für die Chargen-Nummer `runde-JJJJ-MM-TT`. */
  rundenDatum: string;
  /** Nur Vorschau: vor `REGELWERK_AB` oder an einem Nicht-Montag. Übernehmen ist dann nicht erlaubt. */
  vorschau: boolean;
  bremse: Bremse;
  vorschlaege: Vorschlag[];
}

export interface RundenKontext {
  bremse?: Bremse;
  /** Bewertung der letzten Runden-Änderung je Artikel (nur für Artikel, deren letzter Eintrag eine Runden-Änderung ist). */
  bewertungen?: Map<string, Bewertung>;
  /** Grundgröße der Einstufung (Vorgabe: Impressions und Tempo). */
  grundgroesse?: Grundgroesse;
  /** Runde vorziehen (Chris 02.01.2027: „mach doch erstmal das allererste Update jetzt“): an einem Nicht-Montag übernehmbar, Charge mit dem heutigen Tag. */
  vorziehen?: boolean;
}

/**
 * Testballon (Chris, 18.12.2026): Artikel, die er zum Abverkauf auf 3,99 € gesetzt hat, teils mit von Hand auf 15 bis 20 % gestelltem Anzeigensatz,
 * darf das Regelwerk nicht verändern (weder senken noch anheben). Erkannt an: Artikel der Ladenhüter-Werbung (bis zu deren Ende), Angebotspreis 3,99 €
 * oder ein von Hand gesetzter Satz ab 15 %.
 */
export const TESTBALLON_PREIS = 3.99;
export const TESTBALLON_HANDSATZ_AB = 15;
/**
 * Von Hand gehaltene Sätze (Chris, 31.12.2026): Diese Angebote stehen auf einem Handsatz, den das Regelwerk (Montags-Runde)
 * nicht senken darf, auch wenn sie zuletzt verkauft wurden. Anheben bleibt möglich. Enthält nur Einzelfälle, bewusst klein.
 * RA03-DE082 Menschenfresserkäfer Platinum SecR (zu viele gekauft, Satz 15 %).
 */
export const HAND_HALTEN_ARTIKEL: ReadonlySet<string> = new Set(["cms2tu2uy00ji7dqaa2uvtndb"]);
export function istTestballon(a: Pick<RegelArtikel, "articleId" | "price"> & Partial<Pick<RegelArtikel, "daysSinceSale" | "listedDays">>, letzter: RateEntry | null, heute: string): boolean {
  if (abverkaufMindestsatz(a.articleId, heute) !== null) return true;
  if (HAND_HALTEN_ARTIKEL.has(a.articleId) && !!letzter && letzter.source === "hand") return true;
  if (a.price !== null && Math.abs(a.price - TESTBALLON_PREIS) < 0.005) return true;
  if (!(!!letzter && letzter.source === "hand" && letzter.rate >= TESTBALLON_HANDSATZ_AB - 1e-9)) return false;
  // Ein Handsatz ab 15 % schützt nur, solange die Karte noch Ladenhüter ist; wird sie verkauft, gilt wieder die normale Regel (Chris 31.12.2026).
  const t = tageOhneVerkauf({ daysSinceSale: a.daysSinceSale ?? null, listedDays: a.listedDays ?? null });
  return t === null ? a.listedDays == null : t > REGEL_LADENHUETER_TAGE;
}

export const chargeFuer = (rundenDatum: string): string => `${RUNDE_PREFIX}${rundenDatum}`;

/** Letzter Eintrag, sein Tag und der Sweetspot-Sperrtag aus dem Verlauf eines Artikels (ältester zuerst). */
export function verlaufStand(h: RateEntry[] | undefined, startRate = 9): { rate: number; since: string | null; letzter: RateEntry | null; sperreBis: string | null } {
  const letzter = h && h.length > 0 ? h[h.length - 1] : null;
  const lock = [...(h ?? [])].reverse().find((e) => e.reason !== null && (e.reason.startsWith(REGEL_ZURUECK) || e.reason.startsWith(SWEET_REASON)));
  const day = (d: Date) => dayKey(d.toISOString());
  return {
    rate: letzter ? letzter.rate : startRate,
    since: letzter ? day(letzter.since) : null,
    letzter,
    sperreBis: lock ? addDays(day(lock.since), REGEL_SWEET_TAGE) : null,
  };
}

/** Ist der letzte Eintrag eine Änderung dieses Regelwerks (Runde, kein „zurück“), die noch bewertet werden muss? */
export const istRundenAenderung = (e: RateEntry | null): boolean => !!e && !!e.batch && e.batch.startsWith(RUNDE_PREFIX) && !(e.reason ?? "").startsWith(REGEL_ZURUECK);

/**
 * Plant eine Runde für `heute` (YYYY-MM-DD, Berliner Tag). Je Artikel genau ein Vorschlag:
 *  1. Test läuft / nicht aktiv / kein Bestand → halten.
 *  2. Obergrenze (35 % des DB) überschritten → senken (gilt immer, auch in der 14-Tage-Frist und trotz Bremse).
 *  3. Letzte Runden-Änderung bewertet mit „zurück“ → zurück auf den alten Satz (danach 60 Tage Sweetspot-Sperre gegen Senkungen).
 *     Noch nicht bewertbar (Änderung jünger als 14 Tage, oder Zahlen fehlen) → warten.
 *  4. Jüngste Änderung (jeder Art) weniger als 14 Tage her → warten.
 *  5. Satz über der Zielspanne → senken (3 Punkte, 5 Punkte ab 6 Punkten Abstand), nicht unter die Spanne; gesperrt bei Sweetspot-Sperre oder Gesamtbremse.
 *     Satz unter der Zielspanne → anheben (nur bei „schwach“/„Ladenhüter“ und wenn die Marge es trägt; sonst bleibt ein laufender Artikel, wo er ist).
 *     Satz in der Spanne → halten.
 * Vorschau (`vorschau: true`) vor `REGELWERK_AB` und an Nicht-Montagen: dieselben Vorschläge, nur nicht übernehmbar.
 */
export function planeRunde(heute: string, artikel: RegelArtikel[], verlauf: Map<string, RateEntry[]>, ctx: RundenKontext = {}): Runde {
  const vorschau = heute < REGELWERK_AB || (!istMontag(heute) && !ctx.vorziehen);
  const rundenDatum = vorschau ? naechsteRunde(heute) : heute;
  const bremse = ctx.bremse ?? gesamtbremse(null);
  const label = dm(rundenDatum);
  const out: Vorschlag[] = [];

  for (const a of artikel) {
    const z = zielspanne(a, ctx.grundgroesse);
    const st = verlaufStand(verlauf.get(a.articleId));
    const rate = st.rate;
    const zielTxt = `${nf(z.min)}–${nf(z.max)} %`;
    const anteilTxt = z.organischerAnteil === null ? null : z.grundgroesse === "verkaeufe" ? `organisch ${nf(z.organischerAnteil * 100)} %` : `organische Impressions ${nf(z.organischerAnteil * 100)} %, ${nf(z.verkaufJe30 ?? 0, 1)} Stück/30 T.`;
    const mk = (aktion: RundenAktion, neu: number, grund: string): Vorschlag => ({
      articleId: a.articleId,
      name: a.name,
      itemId: a.itemId,
      aktion,
      rate,
      neuerSatz: neu,
      schritt: round1(neu - rate),
      stufe: z.stufe,
      ziel: { min: z.min, max: z.max },
      organischerAnteil: z.organischerAnteil,
      obergrenze: z.obergrenze,
      grund,
    });
    const halten = (grund: string) => mk("halten", rate, grund);
    const warten = (grund: string) => mk("warten", rate, grund);

    if (a.inTest) { out.push(halten("Test läuft, Satz bleibt")); continue; }
    if (istTestballon(a, st.letzter, heute)) { out.push(halten("Testballon (Abverkauf 3,99 € / Handsatz ab 15 %): Satz bleibt, das Regelwerk fasst ihn nicht an")); continue; }
    if (!a.active || !(a.stock !== null && a.stock > 0)) { out.push(halten(!a.active ? "Angebot nicht aktiv" : "kein Bestand")); continue; }

    // 2. Obergrenze: Gebühr frisst zu viel DB.
    if (rate > z.obergrenze + 1e-9) {
      const neu = Math.max(REGEL_MIN, round1(Math.max(z.obergrenze, rate - schrittFuer(rate - z.obergrenze))));
      if (rate <= REGEL_MIN + 1e-9) { out.push(halten("Mindestsatz erreicht")); continue; }
      out.push(mk("senken", neu, `Runde ${label}: Satz frisst zu viel DB (Obergrenze ${nf(z.obergrenze, 1)} %), ${signed(neu - rate, 0)} Punkte`));
      continue;
    }

    // 3. Bewertung der letzten Runden-Änderung.
    const letzteAenderung = istRundenAenderung(st.letzter);
    const bew = letzteAenderung ? ctx.bewertungen?.get(a.articleId) : undefined;
    if (letzteAenderung && bew?.entscheidung === "zurück" && st.letzter) {
      const alt = st.letzter.prevRate ?? rate;
      out.push(mk("zurück", alt, `${REGEL_ZURUECK} auf ${nf(alt, 1)} %: ${bew.grund}; ${REGEL_SWEET_TAGE} Tage Sweetspot-Sperre`));
      continue;
    }
    const alter = st.since === null ? null : daysBetween(st.since, heute);
    // Ladenhüter (über 180 Tage ohne Verkauf) haben keinen Verkauf, der einbrechen könnte: jede Woche ein Schritt, ohne auf die Bewertung zu warten (Chris 31.12.2026).
    const schnell = z.stufe === "ladenhueter";
    const minTage = schnell ? REGEL_MIN_TAGE_LADENHUETER : REGEL_MIN_TAGE;
    if (alter !== null && alter < minTage) { out.push(warten(`Satz gilt erst seit ${dm(st.since as string)}, frühestens nach ${minTage} Tagen wieder ändern`)); continue; }
    if (!schnell && letzteAenderung && (!bew || bew.entscheidung === "offen")) { out.push(warten(`Bewertung der Änderung vom ${dm(st.since as string)} steht noch aus (2 volle Wochen nötig)`)); continue; }

    // 5. Zielspanne.
    if (z.ohneZahlen) { out.push(halten("keine Traffic-Zahlen von eBay, Satz bleibt")); continue; }
    const kopf = anteilTxt ? `${anteilTxt}` : z.verkaufJe30 !== null && z.verkaufJe30 < REGEL_LAEUFT_JE_30 ? "verkauft kaum" : "";
    const pre = `Runde ${label}: ${kopf ? `${kopf} → ` : ""}Ziel ${zielTxt}`;
    if (rate > z.max + 1e-9) {
      if (st.sperreBis !== null && st.sperreBis >= heute) { out.push(halten(`Sweetspot gesperrt bis ${dm(st.sperreBis)}, Ziel ${zielTxt}`)); continue; }
      if (bremse.aktiv) { out.push(halten(`Gesamtbremse: Anzeigen-Tempo ${bremse.tempo === null ? "–" : nf(bremse.tempo, 1)} unter 90 % der Basis (${nf(bremse.basis, 1)}), keine Senkung`)); continue; }
      const schritt = schrittFuer(rate - z.max);
      const neu = Math.max(z.min, round1(rate - schritt));
      out.push(mk("senken", neu, `${pre}, ${signed(neu - rate, 0)} Punkte`));
      continue;
    }
    if (rate < z.min - 1e-9) {
      // Nach einer Rücknahme auch kein Anheben in der Sperrzeit, sonst springt ein Ladenhüter alle 4 Wochen hin und her (Review 12.12.2026).
      if (st.sperreBis !== null && st.sperreBis >= heute) { out.push(halten(`nach Rücknahme gesperrt bis ${dm(st.sperreBis)}, Ziel ${zielTxt}`)); continue; }
      const sichtbarkeitsStufe = z.stufe === "schwach" || z.stufe === "ladenhueter";
      if (!sichtbarkeitsStufe) { out.push(halten(`unter der Zielspanne ${zielTxt}, läuft aber gut: bleibt`)); continue; }
      if (!z.margeTraegt) { out.push(halten(a.dbBeforeAds === null ? "EK fehlt, Marge unbekannt: kein Anheben" : `Marge trägt kein höheres Anzeigen-% (Obergrenze ${nf(z.obergrenze, 1)} %)`)); continue; }
      const schritt = schrittFuer(z.min - rate);
      const neu = Math.min(z.max, round1(rate + schritt));
      out.push(mk("anheben", neu, `${pre}, ${signed(neu - rate, 0)} Punkte (mehr Sichtbarkeit, kostet nur beim Verkauf)`));
      continue;
    }
    out.push(halten(`in der Zielspanne ${zielTxt}${anteilTxt ? ` (${anteilTxt})` : ""}`));
  }
  return { heute, rundenDatum, vorschau, bremse, vorschlaege: out };
}

/** Die Vorschläge, die tatsächlich eine Änderung bedeuten. */
export const aenderungen = (r: Runde): Vorschlag[] => r.vorschlaege.filter((v) => (v.aktion === "senken" || v.aktion === "anheben" || v.aktion === "zurück") && v.neuerSatz !== v.rate);

// ---------- Bilanz ----------

export interface BilanzZeile {
  articleId: string;
  /** Tag der Änderung (YYYY-MM-DD). */
  tag: string;
  bewertung: Bewertung;
  /** Die Änderung wurde zurückgenommen (Entscheidung zurück). */
  zurueck: boolean;
}

export interface Bilanz {
  bewertet: number;
  gehalten: number;
  zurueck: number;
  /** € je Woche der gehaltenen Änderungen (Ersparnis, Verlust, Netto). */
  ersparnisWoche: number;
  verlustWoche: number;
  nettoWoche: number;
  /** Aufgelaufen seit Start in €: gehaltene Änderungen mit Netto × Wochen seit Änderung, zurückgenommene mit Netto × 2 Wochen Testzeit. */
  aufgelaufen: number;
}

export function bilanz(zeilen: BilanzZeile[], heute: string): Bilanz {
  const gueltig = zeilen.filter((z) => z.bewertung.entscheidung !== "offen");
  const gehalten = gueltig.filter((z) => !z.zurueck);
  const zur = gueltig.filter((z) => z.zurueck);
  const sum = (l: BilanzZeile[], f: (b: Bewertung) => number) => round2(l.reduce((a, z) => a + f(z.bewertung), 0));
  const wochen = (tag: string) => Math.max(0, daysBetween(tag, heute) / 7);
  const aufgelaufen = round2(gehalten.reduce((a, z) => a + z.bewertung.netto * wochen(z.tag), 0) + zur.reduce((a, z) => a + z.bewertung.netto * 2, 0));
  return {
    bewertet: gueltig.length,
    gehalten: gehalten.length,
    zurueck: zur.length,
    ersparnisWoche: sum(gehalten, (b) => b.ersparnis),
    verlustWoche: sum(gehalten, (b) => b.verlust),
    nettoWoche: sum(gehalten, (b) => b.netto),
    aufgelaufen,
  };
}
