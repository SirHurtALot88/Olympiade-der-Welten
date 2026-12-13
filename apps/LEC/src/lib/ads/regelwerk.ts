import { adCap, BASE_AD_TEMPO, BRAKE_SHARE, daysBetween, MIN_DAYS_BETWEEN_CHANGES, RATE_MAX, RATE_MIN, SWEET_LOCK_DAYS, SWEET_REASON } from "./step";
import { dayKey } from "../orders/days";
import type { RateEntry } from "./rates";

/**
 * Regelwerk „Traffic gegen Ersparnis“ (Chris, 12.12.2026, docs/enterich-cards/ANZEIGENSATZ_JE_ARTIKEL_KONZEPT_12_12.md, Abschnitt 3a).
 * Der Anzeigensatz je Artikel hängt vom Traffic ab, den er sowieso schon bekommt (organischer Anteil der Verkäufe), und von der Beobachtung,
 * wie stark der Verkauf sinkt gegen das gesparte Geld. Reine Funktionen ohne Datenbank (Laden in `regelwerkLoad.ts`).
 *
 * Takt: nur montags in Runden, je Artikel höchstens ein Schritt je 14 Tage, Schritt 1 bis 2 Punkte; Bewertung nach 2 vollen Wochen gegen die 2 Wochen davor,
 * jeweils bereinigt um die unveränderten Artikel derselben Spanne; Netto = Ersparnis − Verlust in € je Woche.
 */

/** Erste echte Runde (Montag). Vorher (und an jedem Nicht-Montag) liefert `planeRunde` nur eine Vorschau. Chris, 12.12.: der 11-%-Test darf unterbrochen werden. */
export const REGELWERK_AB = "2026-12-14";
/** Satzrahmen des Regelwerks: 2 bis 15 % (Chris, 12.12.2026). */
export const REGEL_MIN = RATE_MIN;
export const REGEL_MAX = RATE_MAX;
/** Eine Runde rührt einen Artikel höchstens alle so viele Tage an. */
export const REGEL_MIN_TAGE = MIN_DAYS_BETWEEN_CHANGES;
/** Schrittweite: 1 Punkt, 2 Punkte nur, wenn der Satz mindestens so weit über (bzw. unter) der Zielspanne liegt. */
export const REGEL_WEIT = 3;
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
}

export interface Zielspanne {
  stufe: Stufe;
  label: string;
  /** Organischer Anteil der Verkäufe (0 bis 1); null, wenn nicht aussagekräftig (weniger als 1 Verkauf je 30 Tage). */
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
 * Obergrenze für Ladenhüter (Chris 12.12.2026, freigegeben: „Ladenhüter mit mehr Werbung zu verkaufen und da bis 15 % zu gehen, ist für mich
 * fein … dann soll er einfach nur raus“; Preis senken kostet mehr): ohne Deckel beim Deckungsbeitrag, das gebundene Geld wird frei.
 * Aber Vorsicht bei teuren Karten (Chris: „dann können wir ja 6, 7, 8 % verlieren, was ziemlich viel ist, wenn der Artikel 60 € kostet“):
 * ab 30 € höchstens 13 %, ab 60 € höchstens 11 %.
 */
export const LADENHUETER_TEUER_AB = 30;
export const LADENHUETER_SEHR_TEUER_AB = 60;
export function ladenhueterDeckel(price: number | null): number {
  if (price !== null && price >= LADENHUETER_SEHR_TEUER_AB) return 11;
  if (price !== null && price >= LADENHUETER_TEUER_AB) return 13;
  return REGEL_MAX;
}

/** Verkäufe je 30 Tage aus dem 90-Tage-Bericht (organisch + Anzeige). */
function verkaufJe30(a: RegelArtikel): number | null {
  if (a.organicSold === null && a.adSold === null) return null;
  const days = Math.max(1, a.trafficDays ?? 90);
  return (((a.organicSold ?? 0) + (a.adSold ?? 0)) / days) * 30;
}

/**
 * Zielspanne eines Artikels aus Traffic und Verkaufsanteil (Tabelle Abschnitt 3a):
 *  - Ladenhüter (über 180 Tage ohne Verkauf, auch nie verkauft bei Alter ab 180 Tagen), Marge trägt es: 13–15 % („bis 15“)
 *  - verkauft mindestens 1× je 30 Tage: organischer Anteil ≥ 50 % → 4–6, 25–50 % → 6–8, darunter → 8–10
 *  - verkauft kaum: Impressions im unteren Viertel der Preisklasse → 10–13, sonst 8–10
 * Danach wird die Spanne an die Obergrenze (35 % des DB II vor Anzeigen, höchstens 15 %, mindestens 2 %) gedrückt.
 */
export function zielspanne(a: RegelArtikel): Zielspanne {
  const je30 = verkaufJe30(a);
  const days = Math.max(1, a.trafficDays ?? 90);
  const ohneZahlen = je30 === null;
  const totalSold = (a.organicSold ?? 0) + (a.adSold ?? 0);
  const impPerDay = ((a.organicImpressions ?? 0) + (a.adImpressions ?? 0)) / days;
  const daysNoSale = a.daysSinceSale ?? (a.listedDays !== null && a.listedDays > REGEL_LADENHUETER_TAGE ? a.listedDays : null);

  let stufe: Stufe;
  let anteil: number | null = null;
  const regelmaessig = je30 !== null && je30 >= REGEL_LAEUFT_JE_30 - 1e-9;
  if (regelmaessig) {
    anteil = totalSold > 0 ? (a.organicSold ?? 0) / totalSold : null;
    stufe = anteil !== null && anteil >= 0.5 ? "selbstlaeufer" : anteil !== null && anteil >= 0.25 ? "laeufer" : "normal";
  } else if (daysNoSale !== null && daysNoSale > REGEL_LADENHUETER_TAGE) {
    stufe = "ladenhueter";
  } else if (totalSold === 0 && a.lowQuartileImpressions !== null && impPerDay <= a.lowQuartileImpressions + 1e-12) {
    // „schwach“ nur ohne Verkauf in 90 Tagen: wer 1–2× verkauft hat, ist ein Verkäufer und wird nicht wieder angehoben (Review 12.12.2026).
    stufe = "schwach";
  } else {
    stufe = "normal";
  }
  const info = STUFEN[stufe];
  // Ladenhüter (Chris 12.12.2026): bis 15 %, ohne Deckel beim DB, teure Karten vorsichtiger.
  const obergrenze = stufe === "ladenhueter" ? ladenhueterDeckel(a.price) : adCap(a.dbBeforeAds, a.price);
  const dbBekannt = a.dbBeforeAds !== null && a.price !== null;
  // Ladenhüter: Anheben ist freigegeben, auch ohne EK (Chris 12.12.2026).
  const margeTraegt = stufe === "ladenhueter" || (dbBekannt && obergrenze >= info.spanne.min - 1e-9);
  const max = Math.max(REGEL_MIN, Math.min(info.spanne.max, obergrenze));
  const min = Math.max(REGEL_MIN, Math.min(info.spanne.min, max));
  return { stufe, label: info.label, organischerAnteil: anteil, verkaufJe30: je30 === null ? null : round2(je30), tabelle: info.spanne, obergrenze, min, max, margeTraegt, ohneZahlen };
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
 *  5. Satz über der Zielspanne → senken (1 Punkt, 2 Punkte ab 3 Punkten Abstand), nicht unter die Spanne; gesperrt bei Sweetspot-Sperre oder Gesamtbremse.
 *     Satz unter der Zielspanne → anheben (nur bei „schwach“/„Ladenhüter“ und wenn die Marge es trägt; sonst bleibt ein laufender Artikel, wo er ist).
 *     Satz in der Spanne → halten.
 * Vorschau (`vorschau: true`) vor `REGELWERK_AB` und an Nicht-Montagen: dieselben Vorschläge, nur nicht übernehmbar.
 */
export function planeRunde(heute: string, artikel: RegelArtikel[], verlauf: Map<string, RateEntry[]>, ctx: RundenKontext = {}): Runde {
  const vorschau = heute < REGELWERK_AB || !istMontag(heute);
  const rundenDatum = vorschau ? naechsteRunde(heute) : heute;
  const bremse = ctx.bremse ?? gesamtbremse(null);
  const label = dm(rundenDatum);
  const out: Vorschlag[] = [];

  for (const a of artikel) {
    const z = zielspanne(a);
    const st = verlaufStand(verlauf.get(a.articleId));
    const rate = st.rate;
    const zielTxt = `${nf(z.min)}–${nf(z.max)} %`;
    const anteilTxt = z.organischerAnteil === null ? null : `organisch ${nf(z.organischerAnteil * 100)} %`;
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
    if (!a.active || !(a.stock !== null && a.stock > 0)) { out.push(halten(!a.active ? "Angebot nicht aktiv" : "kein Bestand")); continue; }

    // 2. Obergrenze: Gebühr frisst zu viel DB.
    if (rate > z.obergrenze + 1e-9) {
      const neu = Math.max(REGEL_MIN, round1(Math.max(z.obergrenze, rate - (rate - z.obergrenze >= REGEL_WEIT ? 2 : 1))));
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
    if (alter !== null && alter < REGEL_MIN_TAGE) { out.push(warten(`Satz gilt erst seit ${dm(st.since as string)}, frühestens nach ${REGEL_MIN_TAGE} Tagen wieder ändern`)); continue; }
    if (letzteAenderung && (!bew || bew.entscheidung === "offen")) { out.push(warten(`Bewertung der Änderung vom ${dm(st.since as string)} steht noch aus (2 volle Wochen nötig)`)); continue; }

    // 5. Zielspanne.
    if (z.ohneZahlen) { out.push(halten("keine Traffic-Zahlen von eBay, Satz bleibt")); continue; }
    const kopf = anteilTxt ? `${anteilTxt}` : z.verkaufJe30 !== null && z.verkaufJe30 < REGEL_LAEUFT_JE_30 ? "verkauft kaum" : "";
    const pre = `Runde ${label}: ${kopf ? `${kopf} → ` : ""}Ziel ${zielTxt}`;
    if (rate > z.max + 1e-9) {
      if (st.sperreBis !== null && st.sperreBis >= heute) { out.push(halten(`Sweetspot gesperrt bis ${dm(st.sperreBis)}, Ziel ${zielTxt}`)); continue; }
      if (bremse.aktiv) { out.push(halten(`Gesamtbremse: Anzeigen-Tempo ${bremse.tempo === null ? "–" : nf(bremse.tempo, 1)} unter 90 % der Basis (${nf(bremse.basis, 1)}), keine Senkung`)); continue; }
      const schritt = rate - z.max >= REGEL_WEIT ? 2 : 1;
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
      const schritt = z.min - rate >= REGEL_WEIT ? 2 : 1;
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
