/**
 * KLAUSELN IM KLUB-ANGEBOT (S7, 21.12., Stempel `verhandlungKlauseln`, Doku `docs/regeln/verhandlung-klauseln.md`). Rein, ohne schwere Abhaengigkeiten: das Profil darf das Modul im Browser laden.
 *
 * Chris 21.12.: Regler statt Zahlen eintippen; Weiterverkaufsanteil in 5-%-Schritten (nur vom Gewinn), Boni in 0,5er-Schritten. Alle Zahlen sind Vorschlaege, ungemessen.
 */
import type { AngebotKlauseln } from "@/lib/data/olyDataTypes";
import { rueckkaufBegrenzen, rueckkaufSatz } from "@/lib/market/rueckkauf";

export const KLAUSELN = {
  /** Weiterverkaufsanteil: 0 bis 30 % in 5er-Schritten, nur vom Gewinn. */
  weiterverkaufMax: 30,
  weiterverkaufSchritt: 5,
  /** Einsatz-Bonus: nach so vielen Einsaetzen (Regler in 5er-Schritten, 0 = kein Bonus), Betrag in 0,5er-Schritten. */
  einsaetzeSchritt: 5,
  einsaetzeMax: 30,
  bonusSchritt: 0.5,
  /** Hoechster Bonus als Anteil des Marktwerts (mindestens 2 C, damit auch billige Spieler einen Bonus haben koennen). */
  bonusMaxAnteilMw: 0.3,
  bonusMin: 2,
  /** Bonus je Spieltag mit Einsatz (Stempel `einsatzBoni`): hoechstens so viele Spieltage (5er-Schritte, 0 = kein Bonus), Betrag je Spieltag in 0,1er-Schritten. */
  spieltageSchritt: 5,
  spieltageMax: 30,
  jeSpieltagSchritt: 0.1,
  /** Hoechster Betrag je Spieltag als Anteil des Marktwerts (mindestens 0,5 C). */
  jeSpieltagAnteilMw: 0.03,
  jeSpieltagMin: 0.5,
  /** Spaeteres Geld zaehlt weniger: je weitere 5 Einsaetze bzw. Zahlungen sinkt der Zeitwert um so viel (nur mit Stempel `einsatzBoni`). */
  zeitwertJeStufe: 0.02,
  /** Wie lange die Klauseln gelten (in Saisons ab dem Wechsel). */
  weiterverkaufSaisons: 5,
  bonusSaisons: 2,
  /** Der Verkaeufer rechnet unsicher: so viel vom erwarteten Gewinn zaehlt er. */
  unsicherheit: 0.6,
  /** Zeitwert des Bonus (spaeter fliessendes Geld). */
  bonusZeitwert: 0.95,
  /** Wahrscheinlichkeit, den Einsatz-Meilenstein zu erreichen: zwischen so viel und so viel (nach Kaderrang). */
  pMin: 0.2,
  pMax: 0.9,
  /** Mehr als dieser Anteil des Richtpreises darf eine Klausel dem Verkaeufer nie wert sein (er will nicht fast nur Hoffnung). */
  abschlagMax: 0.25,
} as const;

/** Der groesste erlaubte Bonus fuer einen Spieler mit diesem Marktwert, auf 0,5 gerundet. */
export function bonusMaxFuer(marktwert: number): number {
  const roh = Math.max(KLAUSELN.bonusMin, (Number.isFinite(marktwert) ? marktwert : 0) * KLAUSELN.bonusMaxAnteilMw);
  return Math.floor(roh / KLAUSELN.bonusSchritt) * KLAUSELN.bonusSchritt;
}

/** Der groesste erlaubte Betrag je Spieltag fuer einen Spieler mit diesem Marktwert, auf 0,1 abgerundet. */
export function jeSpieltagMaxFuer(marktwert: number): number {
  const roh = Math.max(KLAUSELN.jeSpieltagMin, (Number.isFinite(marktwert) ? marktwert : 0) * KLAUSELN.jeSpieltagAnteilMw);
  return Math.floor(roh * 10 + 1e-9) / 10;
}

/** Zeitwert der `nr`-ten Zahlung bzw. einer Schwelle von `nr` Einsaetzen: je spaeter, desto weniger ist das Geld dem Verkaeufer wert. */
export function zeitwertFuer(nr: number): number {
  return KLAUSELN.bonusZeitwert - KLAUSELN.zeitwertJeStufe * Math.max(0, Math.ceil(nr / 5) - 1);
}

function aufSchritt(wert: number, schritt: number): number {
  return Math.round(wert / schritt) * schritt;
}

/**
 * Bringt die Klauseln eines Gebots in die erlaubte Form: Anteil 0 bis 30 in 5er-Schritten, Einsaetze 5 bis 30 in 5er-Schritten, Betrag 0,5 bis zum Hoechstwert in 0,5er-Schritten.
 * Nichts Sinnvolles uebrig: `null`. Ohne Marktwert wird der Bonus nicht gedeckelt. Den Bonus je Spieltag gibt es nur mit `spieltagErlaubt` (Stempel `einsatzBoni`).
 */
export function klauselnBegrenzen(eingabe: AngebotKlauseln | null | undefined, marktwert: number | null = null, spieltagErlaubt = false, rueckkaufErlaubt = false): AngebotKlauseln | null {
  if (!eingabe) return null;
  const roh = Number(eingabe.weiterverkaufProzent);
  const prozent = Number.isFinite(roh) ? Math.max(0, Math.min(KLAUSELN.weiterverkaufMax, aufSchritt(roh, KLAUSELN.weiterverkaufSchritt))) : 0;
  const b = eingabe.einsatzBonus;
  let bonus: AngebotKlauseln["einsatzBonus"] = null;
  if (b) {
    const einsaetze = Math.max(0, Math.min(KLAUSELN.einsaetzeMax, aufSchritt(Number(b.einsaetze), KLAUSELN.einsaetzeSchritt)));
    const max = marktwert != null && marktwert > 0 ? bonusMaxFuer(marktwert) : Number.POSITIVE_INFINITY;
    const betrag = Math.min(max, aufSchritt(Number(b.betrag), KLAUSELN.bonusSchritt));
    if (einsaetze > 0 && Number.isFinite(betrag) && betrag > 0) bonus = { einsaetze, betrag: Math.round(betrag * 100) / 100 };
  }
  const s = spieltagErlaubt ? eingabe.spieltagBonus : null;
  let jeSpieltag: AngebotKlauseln["spieltagBonus"] = null;
  if (s) {
    const spieltage = Math.max(0, Math.min(KLAUSELN.spieltageMax, aufSchritt(Number(s.spieltage), KLAUSELN.spieltageSchritt)));
    const max = marktwert != null && marktwert > 0 ? jeSpieltagMaxFuer(marktwert) : Number.POSITIVE_INFINITY;
    const betrag = Math.min(max, aufSchritt(Number(s.betrag), KLAUSELN.jeSpieltagSchritt));
    if (spieltage > 0 && Number.isFinite(betrag) && betrag > 0) jeSpieltag = { spieltage, betrag: Math.round(betrag * 100) / 100 };
  }
  const rueckkauf = rueckkaufErlaubt ? rueckkaufBegrenzen(eingabe.rueckkauf) : null;
  if (prozent <= 0 && !bonus && !jeSpieltag && !rueckkauf) return null;
  return { ...(rueckkauf ? { rueckkauf } : {}), ...(prozent > 0 ? { weiterverkaufProzent: prozent } : {}), ...(bonus ? { einsatzBonus: bonus } : {}), ...(jeSpieltag ? { spieltagBonus: jeSpieltag } : {}) };
}

/** Gibt es irgendeine Klausel im Gebot? */
export function hatKlauseln(klauseln: AngebotKlauseln | null | undefined): boolean {
  return Boolean(klauseln && ((klauseln.weiterverkaufProzent ?? 0) > 0 || (klauseln.einsatzBonus?.betrag ?? 0) > 0 || (klauseln.spieltagBonus?.betrag ?? 0) > 0 || klauseln.rueckkauf));
}

/** Die Klauseln als kurze Saetze („20 % vom Gewinn bei einem Weiterverkauf“, „2,5 C nach 10 Einsätzen“); `zahl` formatiert Geld ohne Einheit. */
export function klauselSaetze(klauseln: AngebotKlauseln | null | undefined, zahl: (wert: number) => string): string[] {
  if (!hatKlauseln(klauseln)) return [];
  const saetze: string[] = [];
  if ((klauseln?.weiterverkaufProzent ?? 0) > 0) saetze.push(`${klauseln!.weiterverkaufProzent} % vom Gewinn bei einem Weiterverkauf`);
  if (klauseln?.einsatzBonus && klauseln.einsatzBonus.betrag > 0) saetze.push(`${zahl(klauseln.einsatzBonus.betrag)} C nach ${klauseln.einsatzBonus.einsaetze} Einsätzen`);
  if (klauseln?.spieltagBonus && klauseln.spieltagBonus.betrag > 0) saetze.push(`${zahl(klauseln.spieltagBonus.betrag)} C je Spieltag mit Einsatz (höchstens ${klauseln.spieltagBonus.spieltage} Spieltage)`);
  if (klauseln?.rueckkauf) saetze.push(rueckkaufSatz(klauseln.rueckkauf));
  return saetze;
}

/** Wort statt Zahl fuer den Wert einer Klausel (der Verkaeufer-Spielraum bleibt verdeckt): Anteil am Richtpreis. */
export type KlauselWertWort = "kaum" | "etwas" | "spuerbar" | "viel";

export function klauselWertWort(wert: number, richtpreis: number): KlauselWertWort {
  const anteil = richtpreis > 0 ? wert / richtpreis : 0;
  return anteil < 0.01 ? "kaum" : anteil < 0.04 ? "etwas" : anteil < 0.08 ? "spuerbar" : "viel";
}

export const KLAUSEL_WORT_TEXT: Record<KlauselWertWort, string> = {
  kaum: "kaum etwas wert",
  etwas: "ein bisschen wert",
  spuerbar: "spürbar wert",
  viel: "viel wert",
};

/**
 * AUSSTIEGSKLAUSEL des Spielers (S8): Hoehe als Vielfaches von max(Marktwert, gezahlter Abloese), nie darunter; der Spieler hat einen Wunsch, der Kaeufer verhandelt (Regler).
 * Rein und leicht, damit der Kasten im Browser mitrechnen kann. Alle Zahlen Vorschlaege.
 */
export const AUSSTIEG = {
  vielfachesMin: 1.3,
  vielfachesMax: 2,
  schritt: 0.1,
  /** Gehaltsrabatt, wenn die Klausel genau auf seinem Wunsch liegt; je Schritt darunter kommt dazu (nuetzt ihm), je Schritt darueber geht ab (nuetzt nur dem Klub; Chris 25.12.). */
  rabatt: 0.03,
  rabattJeSchrittUnter: 0.005,
  rabattJeSchrittUeber: 0.01,
  rabattMax: 0.08,
} as const;

/** Vielfaches auf den Raster (0,1) und in die Grenzen gebracht. */
export function ausstiegVielfachesBegrenzen(wert: number | null | undefined, wunsch: number): number {
  const roh = Number.isFinite(Number(wert)) && wert != null ? Number(wert) : wunsch;
  const raster = Math.round(roh / AUSSTIEG.schritt) * AUSSTIEG.schritt;
  return Math.round(Math.min(AUSSTIEG.vielfachesMax, Math.max(AUSSTIEG.vielfachesMin, raster)) * 10) / 10;
}

/** Klauselbetrag (C) aus Basis und Vielfachem, auf 0,5 gerundet. */
export function ausstiegBetragAus(basis: number, vielfaches: number): number {
  return Math.max(0.5, Math.round(basis * vielfaches * 2) / 2);
}

/** Rabatt auf seine Gehaltsforderung (Anteil, 0 bis 8 %), wenn die Klausel bei `vielfaches` liegt und er `wunsch` wollte. */
export function ausstiegRabatt(vielfaches: number, wunsch: number): number {
  const schritte = Math.round((wunsch - vielfaches) / AUSSTIEG.schritt);
  const rabatt = AUSSTIEG.rabatt + (schritte >= 0 ? schritte * AUSSTIEG.rabattJeSchrittUnter : schritte * AUSSTIEG.rabattJeSchrittUeber);
  return Math.round(Math.min(AUSSTIEG.rabattMax, Math.max(0, rabatt)) * 10000) / 10000;
}
