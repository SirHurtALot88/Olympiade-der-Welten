/**
 * GEHALT AUS DER LAGE (Scheiben G0/G1, 19.12., Konzept `transferwelt/gehalt-rework/gehalt-rework-19-12.md` Abschnitt 3, Doku `docs/regeln/gehalts-modell.md`).
 *
 * REIN: Zahlen rein, Zahlen und Zeilen raus. Kein Spielstand, kein Stempel, nichts wird gespeichert. Der Stempel `gehaltsModell` und die
 * Spielstand-Anbindung stehen in `gehalts-lage-spielstand.ts`; bis Scheibe G3 liest KEINE Spielstelle (Kauf, Verlaengerung, Moral, Anzeige) diese Datei.
 *
 *   Marktgehalt = Gehaltsleiter(Marktwert) x Leistung x Verlauf                  (fuer alle Vereine gleich)
 *   Forderung   = Marktgehalt x Besitzstand x Reiz des Teams x Nachfrage x Ego   (je Team eine eigene), Rahmen 0,55 bis 1,60 x Marktgehalt
 *
 * Alle Zahlen sind Startwerte aus dem Konzept (`GEHALTS_LAGE`). Chris am 19.12.: Abstriche (Rabatte) nur begruendet und zusammen hoechstens 20 %;
 * Ego-Typen machen keine; nichts ist Wuerfel.
 */
import { gehaltskurvePerzentil, gehaltskurveStatusFaktor } from "@/lib/contracts/gehaltskurve";

export const GEHALTS_LAGE = {
  /** Rahmen der Forderung als Vielfaches des Marktgehalts. */
  rahmen: { min: 0.55, max: 1.6 },
  /** Leistung: (Bracket-Faktor - 1) x anteil, begrenzt. Bracket-Faktor 0,65 bis 1,65 (`bracketLeistungsFaktor`), also praktisch 0,9125 bis 1,15. */
  leistung: { anteil: 0.25, min: -0.1, max: 0.15 },
  /** Verlauf: halbe Marktwert-Aenderung der Vorsaison (hoechstens +-10 %) plus Alter, zusammen +-15 %. */
  verlauf: { entwicklungAnteil: 0.5, entwicklungMax: 0.1, gesamtMax: 0.15 },
  /** Alters-Teil des Verlaufs; ab `letzteSaison` -15 %. */
  alter: { jung21: 0.05, jung23: 0.03, ab30: [-0.02, -0.04, -0.06, -0.08, -0.1] as readonly number[], letzteSaison: -0.15 },
  /** Der Besitzstand wird erst ab dieser Wirkung (Anteil am Marktgehalt) als eigene Zeile genannt; darunter steckt er nur in der Forderung. */
  besitzstandZeileAb: 0.05,
  /** Stolz auf das alte Gehalt: normal / loyal oder bescheiden / Ego-Typ. */
  stolz: { normal: 0.6, bescheiden: 0.4, ego: 0.8 },
  /** Schwellen der Persoenlichkeitswerte (1 bis 100). Startwerte, G1 legt sie fest. */
  schwelle: { hoch: 60, niedrigEgo: 40, bescheiden: 40, egoVoll: 80 },
  /** Standzeit: Runde 0 bis 2 voll, 3 bis 7 schmilzt der Stolz, ab 8 je Runde -3 % bis zum Boden. */
  standzeit: { vollBis: 2, stolzWegBei: 7, jeRunde: 0.03, boden: 0.6 },
  /** Reiz des Teams. */
  reiz: {
    rufSpielzeit: 0.03,
    rufSpielzeitJung: 0.05,
    /** Wie stark ein zu kleines Team (Ruf unter dem Anspruch) aufschlaegt, gemessen am Rabatt eines Teams ueber dem Anspruch. */
    rufAufschlagAnteil: 0.5,
    jungBis: 23,
    gewichtRufJung: 0.35,
    titelhungerMin: 0.04,
    titelhungerMax: 0.08,
    titelhungerSinkenAb: 0.15,
    titelhungerSinkenVoll: 0.35,
    treueMin: 0.03,
    treueMax: 0.07,
    schmerzMax: 0.1,
    /**
     * Schmerzensgeld allein fuer ein deutlich zu kleines Team. 0 = aus (Chris 19.12.: kleine Teams zahlen heute schon mehr, das soll sich die Waage halten;
     * gemessen am Abbild: mit 0,02 war die Forderung an die unteren 10 Teams fuer Stars 1,7 % hoeher, mit 0 sind es +0,3 % zugunsten der Top 10).
     * Das Schmerzensgeld fuer „unzufrieden bzw. will weg“ (schmerzUnzufrieden) bleibt.
     */
    schmerzKlein: 0.0,
    /** Einsatzzeit (Chris 19.12.): wer spielen will, nimmt fuer einen Stammplatz bis zu 10 % weniger; gemessen gegen seinen Rang im staerksten Team. */
    einsatzMax: 0.1,
    einsatzStammBis: 4,
    einsatzSpanne: 6,
    schmerzUnzufrieden: 0.06,
    rabattDeckel: 0.2,
  },
  /** Nachfrage und Ego: Interessenten je +5 % (hoechstens +15 %), Ego bis +15 %, zusammen hoechstens +30 %. */
  nachfrage: { jeInteressent: 0.05, interessentenMax: 0.15, egoMax: 0.15, summeMax: 0.3 },
  /** Gehaltsluecke = Forderung an den eigenen Verein / aktuelles Gehalt. */
  luecke: { gutBezahlt: 0.93, unterbezahlt: 1.25, nachverhandeln: 1.5, dringend: 2.0, loyalPlus: 0.15, egoMinus: 0.15 },
} as const;

const klemme = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const runde2 = (x: number) => Math.round(x * 100) / 100;

// ---------------------------------------------------------------------------------------------------------------------
// 1. Gehaltsleiter
// ---------------------------------------------------------------------------------------------------------------------

export type GehaltsLeiterStuetze = { marktwert: number; gehalt: number };
/** Die Leiter ist eine kleine Zahlenliste und damit zum Saisonbeginn einfrierbar (G3 legt sie in den Saisonstand). */
export type GehaltsLeiter = { stuetzen: GehaltsLeiterStuetze[]; norm: number };

/** Stuetzstellen als Rang (0 = schwaechster, 1 = staerkster Marktwert) der Gesamtliste. */
export const GEHALTS_LEITER_RAENGE = [0.02, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.98, 0.995] as const;

type PoolEintrag = { marktwert: number; gehalt: number };

/**
 * Baut die Leiter „Rang in der Liga ergibt Gehalt“ aus den heute geforderten Gehaeltern (Mittel um jede Rang-Stuetzstelle) mit der Gehaltskurve L1
 * schon eingerechnet. Die Summe bleibt gleich: geeicht wird ueber `unterVertrag` (sonst ueber die ganze Liste), `norm` ist der Gesamtfaktor.
 * Zwischen den Stuetzstellen wird linear gerechnet; ueber der letzten gilt deren Steigung, unter der ersten ebenso (nie unter 40 % der ersten Stuetze).
 */
export function baueGehaltsLeiter(pool: ReadonlyArray<PoolEintrag>, unterVertrag?: ReadonlyArray<PoolEintrag>): GehaltsLeiter {
  const gueltig = pool.filter((s) => Number.isFinite(s.marktwert) && s.marktwert > 0 && Number.isFinite(s.gehalt) && s.gehalt > 0);
  if (gueltig.length === 0) return { stuetzen: [], norm: 1 };
  const sortiert = [...gueltig].sort((a, b) => a.marktwert - b.marktwert);
  const marktwerte = sortiert.map((s) => s.marktwert);
  const f = (s: PoolEintrag) => gehaltskurveStatusFaktor(gehaltskurvePerzentil(marktwerte, s.marktwert));
  const normQuelle = (unterVertrag && unterVertrag.length > 0 ? unterVertrag : gueltig).filter(
    (s) => Number.isFinite(s.marktwert) && s.marktwert > 0 && Number.isFinite(s.gehalt) && s.gehalt > 0,
  );
  let summeAlt = 0;
  let summeNeu = 0;
  for (const s of normQuelle) {
    summeAlt += s.gehalt;
    summeNeu += s.gehalt * gehaltskurveStatusFaktor(gehaltskurvePerzentil(marktwerte, s.marktwert));
  }
  const norm = summeNeu > 0 ? summeAlt / summeNeu : 1;
  const n = sortiert.length;
  const halb = Math.max(3, Math.round(n * 0.01));
  const roh: GehaltsLeiterStuetze[] = [];
  for (const rang of GEHALTS_LEITER_RAENGE) {
    const mitte = Math.min(n - 1, Math.max(0, Math.round(rang * (n - 1))));
    const von = Math.max(0, mitte - halb);
    const bis = Math.min(n - 1, mitte + halb);
    let mw = 0;
    let gehalt = 0;
    for (let i = von; i <= bis; i++) {
      mw += sortiert[i]!.marktwert;
      gehalt += sortiert[i]!.gehalt * f(sortiert[i]!) * norm;
    }
    const anzahl = bis - von + 1;
    roh.push({ marktwert: mw / anzahl, gehalt: gehalt / anzahl });
  }
  // Nie fallend, Marktwerte streng steigend.
  const stuetzen: GehaltsLeiterStuetze[] = [];
  for (const s of roh) {
    const letzte = stuetzen[stuetzen.length - 1];
    if (letzte && s.marktwert <= letzte.marktwert + 1e-9) continue;
    stuetzen.push({ marktwert: s.marktwert, gehalt: letzte ? Math.max(s.gehalt, letzte.gehalt) : s.gehalt });
  }
  // Eichung auf die Summe: Wer unter Vertrag steht, ist nicht der Durchschnitt seiner Marktwert-Nachbarn (die Teams greifen eher zu guenstigen Spielern,
  // am Abbild vom 19.12. rund +7 %). Die Leiter wird deshalb so skaliert, dass sie ueber genau diese Spieler die heutige Gehaltssumme trifft.
  const leiterSumme = normQuelle.reduce((sum, x) => sum + gehaltsLeiterWert({ stuetzen, norm }, x.marktwert), 0);
  const eichung = leiterSumme > 0 ? summeAlt / leiterSumme : 1;
  return { stuetzen: stuetzen.map((x) => ({ marktwert: x.marktwert, gehalt: x.gehalt * eichung })), norm: norm * eichung };
}

/** Gehalt der Leiter fuer einen Marktwert; 0 ohne Leiter oder ohne brauchbaren Marktwert. */
export function gehaltsLeiterWert(leiter: GehaltsLeiter, marktwert: number): number {
  const s = leiter.stuetzen;
  if (s.length === 0 || !Number.isFinite(marktwert) || marktwert <= 0) return 0;
  if (s.length === 1) return s[0]!.gehalt * (marktwert / s[0]!.marktwert);
  const erste = s[0]!;
  const letzte = s[s.length - 1]!;
  if (marktwert <= erste.marktwert) {
    const steigung = (s[1]!.gehalt - erste.gehalt) / (s[1]!.marktwert - erste.marktwert);
    return Math.max(erste.gehalt * 0.4, erste.gehalt + steigung * (marktwert - erste.marktwert));
  }
  if (marktwert >= letzte.marktwert) {
    const vorletzte = s[s.length - 2]!;
    const steigung = (letzte.gehalt - vorletzte.gehalt) / (letzte.marktwert - vorletzte.marktwert);
    return letzte.gehalt + Math.max(0, steigung) * (marktwert - letzte.marktwert);
  }
  for (let i = 1; i < s.length; i++) {
    if (marktwert <= s[i]!.marktwert) {
      const a = s[i - 1]!;
      const b = s[i]!;
      return a.gehalt + ((b.gehalt - a.gehalt) * (marktwert - a.marktwert)) / (b.marktwert - a.marktwert);
    }
  }
  return letzte.gehalt;
}

// ---------------------------------------------------------------------------------------------------------------------
// 2. Marktgehalt
// ---------------------------------------------------------------------------------------------------------------------

export type MarktgehaltEingabe = {
  marktwert: number;
  /** Leistungs-Faktor im Marktwert-Bracket (0,65 bis 1,65); fehlt = 1 (nicht gespielt). */
  leistungsFaktor?: number | null;
  /** Eingefrorener Marktwert der Vorsaison; fehlt (Saison 1) = keine Entwicklung. */
  marktwertVorsaison?: number | null;
  /** Alter; fehlt (heute in den Daten leer) = kein Alters-Teil. */
  alter?: number | null;
  /** Angekuendigte „Letzte Saison“. */
  letzteSaison?: boolean;
};

export type MarktgehaltErgebnis = {
  marktgehalt: number;
  leiter: number;
  /** Faktor, 0,90 bis 1,15. */
  leistung: number;
  /** Faktor, 0,85 bis 1,15. */
  verlauf: number;
  verlaufEntwicklung: number;
  verlaufAlter: number;
};

/** Alters-Teil des Verlaufs (Konzept 3.1): bis 21 +5 %, 22 bis 23 +3 %, 24 bis 29 nichts, ab 30 -2 % je Jahr bis -10 %. */
export function alterVerlaufsTeil(alter: number | null | undefined, letzteSaison = false): number {
  if (letzteSaison) return GEHALTS_LAGE.alter.letzteSaison;
  if (alter == null || !Number.isFinite(alter)) return 0;
  if (alter <= 21) return GEHALTS_LAGE.alter.jung21;
  if (alter <= 23) return GEHALTS_LAGE.alter.jung23;
  if (alter < 30) return 0;
  const tabelle = GEHALTS_LAGE.alter.ab30;
  return tabelle[Math.min(tabelle.length - 1, Math.floor(alter) - 30)]!;
}

export function marktgehaltFuer(leiter: GehaltsLeiter, eingabe: MarktgehaltEingabe): MarktgehaltErgebnis {
  const L = GEHALTS_LAGE;
  const leiterWert = gehaltsLeiterWert(leiter, eingabe.marktwert);
  const f = eingabe.leistungsFaktor;
  const leistungTeil = f != null && Number.isFinite(f) ? klemme((f - 1) * L.leistung.anteil, L.leistung.min, L.leistung.max) : 0;
  const vor = eingabe.marktwertVorsaison;
  const verlaufEntwicklung =
    vor != null && Number.isFinite(vor) && vor > 0 && eingabe.marktwert > 0
      ? klemme(L.verlauf.entwicklungAnteil * (eingabe.marktwert / vor - 1), -L.verlauf.entwicklungMax, L.verlauf.entwicklungMax)
      : 0;
  const verlaufAlter = alterVerlaufsTeil(eingabe.alter, eingabe.letzteSaison === true);
  const verlaufTeil = klemme(verlaufEntwicklung + verlaufAlter, -L.verlauf.gesamtMax, L.verlauf.gesamtMax);
  const leistung = 1 + leistungTeil;
  const verlauf = 1 + verlaufTeil;
  return { marktgehalt: leiterWert * leistung * verlauf, leiter: leiterWert, leistung, verlauf, verlaufEntwicklung, verlaufAlter };
}

// ---------------------------------------------------------------------------------------------------------------------
// 3. Persoenlichkeit in Gehaltsbegriffen
// ---------------------------------------------------------------------------------------------------------------------

export type GehaltsPersoenlichkeit = Partial<Record<"EHR" | "LOY" | "RAM" | "TEA", number>>;

const wert = (p: GehaltsPersoenlichkeit, k: "EHR" | "LOY" | "RAM" | "TEA") => (typeof p[k] === "number" && Number.isFinite(p[k]) ? (p[k] as number) : 50);

/** Ego-Typ: Rampenlicht hoch UND Teamgeist niedrig. */
export function istEgoTyp(p: GehaltsPersoenlichkeit): boolean {
  return wert(p, "RAM") >= GEHALTS_LAGE.schwelle.hoch && wert(p, "TEA") <= GEHALTS_LAGE.schwelle.niedrigEgo;
}

/**
 * Stolz auf das alte Gehalt: Ego-Typ 0,8; genuegsam (Ehrgeiz bis 40) oder loyal ohne Ehrgeiz 0,4; sonst 0,6.
 * Auslegung des Konzepts: Beispiel 2 (Altstar „ehrgeizig und loyal“) rechnet mit 0,6, also senkt Loyalitaet den Stolz nur, wenn der Spieler nicht ehrgeizig ist.
 */
export function stolzFuer(p: GehaltsPersoenlichkeit): number {
  const S = GEHALTS_LAGE.schwelle;
  if (istEgoTyp(p)) return GEHALTS_LAGE.stolz.ego;
  const ehrgeizig = wert(p, "EHR") >= S.hoch;
  if (wert(p, "EHR") <= S.bescheiden || (wert(p, "LOY") >= S.hoch && !ehrgeizig)) return GEHALTS_LAGE.stolz.bescheiden;
  return GEHALTS_LAGE.stolz.normal;
}

/** Ego-Aufschlag der Forderung (V4-Muster): Ehrgeiz UND Rampenlicht ab 60, voll bei 80, bis +15 %. */
export function egoAufschlagFuer(p: GehaltsPersoenlichkeit): number {
  const { hoch, egoVoll } = GEHALTS_LAGE.schwelle;
  const rampe = (v: number) => klemme((v - hoch) / (egoVoll - hoch), 0, 1);
  return GEHALTS_LAGE.nachfrage.egoMax * Math.min(rampe(wert(p, "EHR")), rampe(wert(p, "RAM")));
}

// ---------------------------------------------------------------------------------------------------------------------
// 4. Forderung an ein Team
// ---------------------------------------------------------------------------------------------------------------------

export type ForderungTeamLage = {
  /** Ruf des Teams minus Anspruch des Spielers, -1 bis +1 (positiv = Team ist besser als sein Anspruch). Platzhalter bis zur Ruf-Skala R1b. */
  rufAbstand: number;
  /** Rang des Spielers im Kader dieses Teams (1 = bester); die besten 6 zaehlen. */
  spielzeitRang?: number | null;
  /** Rang, den er im staerksten Team der Liga haette (Vergleich fuer die Einsatzzeit); fehlt = kein Einsatzzeit-Rabatt. */
  referenzRang?: number | null;
  eigenerVerein?: boolean;
  saisonsImVerein?: number;
  /** Moral gut (nur fuer Treue); fehlt = ja. */
  moralGut?: boolean;
  /** Spieler ist unzufrieden bzw. will weg (Schmerzensgeld). */
  unzufrieden?: boolean;
};

export type ForderungEingabe = {
  marktgehalt: number;
  marktwert: number;
  /** Bisheriges Gehalt (Besitzstand); fehlt = vereinslos ohne Vorvertrag. */
  altesGehalt?: number | null;
  /** Der Verkaeufer hat das Restgehalt schon ausbezahlt: halber Stolz. */
  restgehaltBezahlt?: boolean;
  persoenlichkeit: GehaltsPersoenlichkeit;
  alter?: number | null;
  /** Bester Saison-Marktwert der letzten drei Saisons (nur fuer Titelhunger); fehlt = kein Titelhunger. */
  marktwertBestwert3?: number | null;
  team: ForderungTeamLage;
  /** Echte Interessenten (V4). */
  interessenten?: number;
  /** Marktrunden ohne Angebot (Standzeit, nur Vereinslose und Gelistete). */
  marktRundenOhneAngebot?: number;
  /** Ein echtes Gegenangebot (Gehalt): dann fordert er dieses, auch ueber dem Rahmen. */
  gegenangebot?: number | null;
};

/** Eine Zeile der Aufschluesselung. `anteil` ist der Prozentanteil (+ teurer, - billiger) bzw. beim Marktgehalt/Forderung die Zahl in C. */
export type ForderungZeile = { schluessel: string; name: string; anteil: number; grund: string };

export type ForderungErgebnis = {
  forderung: number;
  marktgehalt: number;
  /** Forderung geteilt durch Marktgehalt. */
  faktor: number;
  zeilen: ForderungZeile[];
  /** Wo der Rahmen gegriffen hat. */
  rahmen: "min" | "max" | null;
  gegenangebotUebernommen: boolean;
  stolz: number;
  egoTyp: boolean;
};

const prozent = (x: number) => Math.round(x * 1000) / 10;

export function forderungFuerTeam(eingabe: ForderungEingabe): ForderungErgebnis {
  const L = GEHALTS_LAGE;
  const markt = Math.max(0, eingabe.marktgehalt);
  const p = eingabe.persoenlichkeit;
  const t = eingabe.team;
  const egoTyp = istEgoTyp(p);
  const zeilen: ForderungZeile[] = [];

  // --- Standzeit (nur Zaehler, keine Annahme): Stolz schmilzt von Runde 3 bis 7, danach -3 % je Runde bis zum Boden.
  const runden = Math.max(0, Math.floor(eingabe.marktRundenOhneAngebot ?? 0));
  const stolzSchmelze = runden <= L.standzeit.vollBis ? 1 : clamp01((L.standzeit.stolzWegBei - runden) / (L.standzeit.stolzWegBei - L.standzeit.vollBis));
  const standzeitFaktor = runden <= L.standzeit.stolzWegBei ? 1 : Math.max(L.standzeit.boden, 1 - L.standzeit.jeRunde * (runden - L.standzeit.stolzWegBei));

  // --- Besitzstand: wer mehr verdient als der Markt zahlt, haengt an seinem alten Gehalt.
  const stolz = stolzFuer(p) * (eingabe.restgehaltBezahlt ? 0.5 : 1) * stolzSchmelze;
  const alt = eingabe.altesGehalt ?? null;
  const besitz = alt != null && Number.isFinite(alt) && alt > markt ? stolz * (alt - markt) : 0;
  const basis = markt + besitz;
  // Kleine Besitzstaende (unter 5 % des Marktgehalts) rechnen mit, bekommen aber keine eigene Zeile: sonst sieht es aus, als haenge jeder am alten Gehalt.
  if (besitz > 0 && markt > 0 && besitz / markt >= L.besitzstandZeileAb) zeilen.push({ schluessel: "besitzstand", name: "Hängt am alten Gehalt", anteil: prozent(besitz / markt), grund: `„Ich habe ${runde2(alt!)} verdient.“` });

  // --- Reiz des Teams. Positive Werte = Rabatt (billiger), je mit eigenem Grund.
  const jung = eingabe.alter != null && eingabe.alter <= L.reiz.jungBis;
  const sRuf = clamp(t.rufAbstand / 0.3, -1, 1);
  // „Will spielen“ (Ehrgeiz ab 60, kein Ego-Typ): sein Stammplatz-Rabatt steckt in der eigenen Zeile Einsatzzeit und zaehlt nicht doppelt in Ruf und Spielzeit.
  const willSpielen = !egoTyp && wert(p, "EHR") >= L.schwelle.hoch;
  // Den Rabatt fuer den Stammplatz bekommt er in der Zeile Einsatzzeit; auf der Bank wird er trotzdem teurer.
  const sZeitRoh = t.spielzeitRang != null && Number.isFinite(t.spielzeitRang) ? clamp((6 - t.spielzeitRang) / 4, -1, 1) : null;
  const sZeit = sZeitRoh == null ? null : willSpielen ? Math.min(0, sZeitRoh) : sZeitRoh;
  const amplitude = jung ? L.reiz.rufSpielzeitJung : L.reiz.rufSpielzeit;
  const gRuf = sZeit == null ? 1 : jung ? L.reiz.gewichtRufJung : 0.5;
  const rufSpielzeitRoh = amplitude * (gRuf * sRuf + (sZeit == null ? 0 : (1 - gRuf) * sZeit));
  const rufSpielzeit = rufSpielzeitRoh < 0 ? rufSpielzeitRoh * L.reiz.rufAufschlagAnteil : rufSpielzeitRoh;
  const rabatte: Array<{ schluessel: string; name: string; wert: number; grund: string }> = [];
  let aufschlaege = 0;
  if (Math.abs(rufSpielzeit) > 1e-9) {
    const grund = `${t.spielzeitRang != null ? `Platz ${t.spielzeitRang} im Kader, ` : ""}Team ${t.rufAbstand >= 0 ? "über" : "unter"} seinem Anspruch`;
    if (rufSpielzeit > 0 && !egoTyp) rabatte.push({ schluessel: "rufSpielzeit", name: "Ruf und Spielzeit", wert: rufSpielzeit, grund });
    else if (rufSpielzeit < 0) {
      aufschlaege += -rufSpielzeit;
      zeilen.push({ schluessel: "rufSpielzeit", name: "Ruf und Spielzeit", anteil: prozent(-rufSpielzeit), grund });
    }
  }
  if (willSpielen && t.spielzeitRang != null && t.referenzRang != null && t.spielzeitRang <= L.reiz.einsatzStammBis) {
    const w = L.reiz.einsatzMax * clamp01((t.referenzRang - t.spielzeitRang) / L.reiz.einsatzSpanne);
    if (w > 1e-9) rabatte.push({ schluessel: "einsatzzeit", name: "Einsatzzeit", wert: w, grund: `Stammplatz (Platz ${t.spielzeitRang}), im stärksten Team wäre er Platz ${t.referenzRang}; er will spielen` });
  }
  const best = eingabe.marktwertBestwert3;
  if (!egoTyp && best != null && best > 0 && wert(p, "EHR") >= L.schwelle.hoch && t.rufAbstand >= 0.25) {
    const sinken = 1 - eingabe.marktwert / best;
    if (sinken >= L.reiz.titelhungerSinkenAb) {
      const w = L.reiz.titelhungerMin + (L.reiz.titelhungerMax - L.reiz.titelhungerMin) * clamp01((sinken - L.reiz.titelhungerSinkenAb) / (L.reiz.titelhungerSinkenVoll - L.reiz.titelhungerSinkenAb));
      rabatte.push({ schluessel: "titelhunger", name: "Titelhunger", wert: w, grund: `Werte stark gesunken (${prozent(-sinken)} % seit dem Bestwert), ehrgeizig` });
    }
  }
  if (!egoTyp && t.eigenerVerein && (t.saisonsImVerein ?? 0) >= 2 && wert(p, "LOY") >= L.schwelle.hoch && t.moralGut !== false) {
    const w = L.reiz.treueMin + (L.reiz.treueMax - L.reiz.treueMin) * clamp01((wert(p, "LOY") - L.schwelle.hoch) / 30);
    rabatte.push({ schluessel: "treue", name: "Treue", wert: w, grund: `seit ${t.saisonsImVerein} Saisons hier, loyal` });
  }
  const klein = clamp01((-t.rufAbstand - 0.25) / 0.25);
  const schmerz = Math.min(L.reiz.schmerzMax, Math.max(klein * L.reiz.schmerzKlein, t.unzufrieden ? L.reiz.schmerzUnzufrieden : 0));
  if (schmerz > 1e-9) {
    aufschlaege += schmerz;
    zeilen.push({ schluessel: "schmerzensgeld", name: "Schmerzensgeld", anteil: prozent(schmerz), grund: klein > 0 ? "Team deutlich zu klein für den Spieler" : "unzufrieden bzw. will weg" });
  }
  // Rabatte zusammen hoechstens 20 %.
  const rabattSumme = rabatte.reduce((s, r) => s + r.wert, 0);
  const skala = rabattSumme > L.reiz.rabattDeckel ? L.reiz.rabattDeckel / rabattSumme : 1;
  for (const r of rabatte) zeilen.push({ schluessel: r.schluessel, name: r.name, anteil: prozent(-r.wert * skala), grund: r.grund });
  const reiz = 1 - rabattSumme * skala + aufschlaege;

  // --- Nachfrage und Ego: zusammen hoechstens +30 %.
  const interessenten = Math.min(L.nachfrage.interessentenMax, L.nachfrage.jeInteressent * Math.max(0, eingabe.interessenten ?? 0));
  const ego = egoAufschlagFuer(p);
  const nachfrageSumme = interessenten + ego;
  const nachfrageSkala = nachfrageSumme > L.nachfrage.summeMax ? L.nachfrage.summeMax / nachfrageSumme : 1;
  if (interessenten > 0) zeilen.push({ schluessel: "interessenten", name: "Andere Vereine wollen den Spieler", anteil: prozent(interessenten * nachfrageSkala), grund: `${eingabe.interessenten} Interessenten` });
  if (ego > 1e-9) zeilen.push({ schluessel: "ego", name: "Ego", anteil: prozent(ego * nachfrageSkala), grund: "ehrgeizig und im Rampenlicht" });
  if (standzeitFaktor < 1) zeilen.push({ schluessel: "standzeit", name: "Ohne Angebot", anteil: prozent(standzeitFaktor - 1), grund: `seit ${runden} Marktrunden ohne Angebot` });

  let forderung = basis * reiz * (1 + nachfrageSumme * nachfrageSkala) * standzeitFaktor;
  let rahmen: ForderungErgebnis["rahmen"] = null;
  const minWert = markt * L.rahmen.min;
  const maxWert = markt * L.rahmen.max;
  if (forderung > maxWert) {
    forderung = maxWert;
    rahmen = "max";
  } else if (forderung < minWert) {
    forderung = minWert;
    rahmen = "min";
  }
  let gegenangebotUebernommen = false;
  if (eingabe.gegenangebot != null && Number.isFinite(eingabe.gegenangebot) && eingabe.gegenangebot > forderung) {
    forderung = eingabe.gegenangebot;
    gegenangebotUebernommen = true;
  }
  return { forderung, marktgehalt: markt, faktor: markt > 0 ? forderung / markt : 0, zeilen, rahmen, gegenangebotUebernommen, stolz: stolzFuer(p), egoTyp };
}

function clamp01(x: number) {
  return clamp(x, 0, 1);
}
function clamp(x: number, lo: number, hi: number) {
  return klemme(x, lo, hi);
}

// ---------------------------------------------------------------------------------------------------------------------
// 5. Gehaltsluecke (Konzept Abschnitt 4)
// ---------------------------------------------------------------------------------------------------------------------

export type GehaltsLueckeStufe = "gutBezahlt" | "zufrieden" | "unterbezahlt" | "nachverhandeln" | "dringend";

export const GEHALTS_LUECKE_WORT: Readonly<Record<GehaltsLueckeStufe, string>> = {
  gutBezahlt: "gut bezahlt",
  zufrieden: "zufrieden",
  unterbezahlt: "fühlt sich unterbezahlt",
  nachverhandeln: "will nachverhandeln",
  dringend: "dringend",
};

/** Gehaltsluecke = Forderung an den EIGENEN Verein / aktuelles Gehalt. Loyale Typen haben um 0,15 hoehere Schwellen, Ego-Typen um 0,15 niedrigere. */
export function gehaltsLueckeFuer(forderungEigenerVerein: number, gehalt: number, p: GehaltsPersoenlichkeit): { luecke: number; stufe: GehaltsLueckeStufe } {
  const L = GEHALTS_LAGE.luecke;
  const luecke = gehalt > 0 ? forderungEigenerVerein / gehalt : Number.POSITIVE_INFINITY;
  const versatz = istEgoTyp(p) ? -L.egoMinus : wert(p, "LOY") >= GEHALTS_LAGE.schwelle.hoch ? L.loyalPlus : 0;
  const stufe: GehaltsLueckeStufe =
    luecke >= L.dringend + versatz ? "dringend" : luecke >= L.nachverhandeln + versatz ? "nachverhandeln" : luecke >= L.unterbezahlt + versatz ? "unterbezahlt" : luecke < L.gutBezahlt ? "gutBezahlt" : "zufrieden";
  return { luecke, stufe };
}
