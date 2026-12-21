/**
 * VORSTAND: DYNAMISCHE GEHALTSQUOTE MIT BOOST (21.12.; Stempel-Marke `vorstandGehaltBasis.quote = "dynamisch"`, Doku `docs/regeln/vorstand-gehalt-basis.md`, Bericht `/mnt/project-files/gehalt-analyse/vorstand-feste-einnahmen-und-quote-21-12.md`).
 *
 * Chris 21.12.: Das Gehaltsbudget ergibt sich aus dem, was ein Team einnimmt, und einem Teil des Cashs auf dem Konto. 110 % sind nicht das absolute Maximum, sondern das vorlaeufige:
 * ist die Ruecklage gedeckt und viel Cash da, darf der Vorstand bis zu 50 % mehr freigeben (Liga 1: 80 -> 120). Es gibt also Kuerzungen UND Boosts.
 *
 * Jede Saison (zum Saisonstart, nie mittendrin) rechnet der Vorstand je Team eine ZIELQUOTE Grundquote = 100 + Vertrauen, Kassenpolster (nur kuerzend), Betriebsergebnis der
 * Vorsaison, Weltwirtschaft; GM-Typ (Finanzwert der Identitaet) und Ehrgeiz bestimmen die Angriffslust des Boosts. Die wirksame Quote folgt Q* nur in Schritten von hoechstens 10 Punkten je Saison (Daempfung).
 *
 * BOOST-REGEL (Chris 21.12.: die Grundquote kommt aus dem Vorstandsvertrauen und ist NICHT pauschal 110 %): die GRUNDQUOTE G des Teams (100 plus die sechs Bausteine, 75 bis 110) ist der Boden. Darauf sitzt der Boost:
 * hoechstens +50 % von G (G 100 -> 150, G 90 -> 135), nie ueber 150, und nur soweit er gedeckt ist: die Mehrkosten ueber G tragen 30 % des Puffers (Fans, Marketing, Medaillen) und das Polster ueber der
 * Ruecklage, verteilt auf `BOOST_LAUFZEIT` = 2 Saisons (Mehrbetrag_max = 0,3 x Puffer + Polster / 2). Nur gesunde Teams (Grundquote ab 90, Polster ueber der Ruecklage, feste Einnahmen nicht eingebrochen);
 * wie viel der Vorstand davon freigibt, bestimmt die Angriffslust (ehrgeizig und draengend 100 %, normal 50 %, bescheiden und sparsam 0 %). Die Grundquote bewegt sich je Saison um hoechstens 10 Punkte, der Boost
 * waechst um hoechstens 10 Punkte je Saison und faellt, sobald das Team nicht mehr gesund ist oder das Polster ihn nicht mehr traegt, gedaempft (je Saison hoechstens 15 Punkte weniger, in Krise 25) zurueck auf die Grundquote.
 *
 * HALTUNG (Chris 21.12., Ambition und Finanzstil): wie viel Polster und Puffer ein Team braucht, um hohe Prozente zu erreichen, haengt von seiner Haltung h ab (-1 sparsam und bescheiden bis +1 ehrgeizig und draengend,
 * aus Ehrgeiz und Finanzwert der Identitaet). Ein aggressives Team darf mehr vom Puffer mittragen (30 % + 15 % x h) und verteilt das Polster auf weniger Saisons (2 - 0,75 x h): es erreicht dieselbe Quote mit weniger Polster.
 * Ein Sicherheitsteam verlangt mehr Polster fuer dieselbe Quote und pusht kaum.
 * SONDERREGEL SPARSAME MIT GROSSEM POLSTER (Cash Creators: Ehrgeiz 2, Finanzwert 10): ein Team mit sparsamem GM-Typ (Finanzwert ab 7) greift trotzdem voll an (Angriffslust 100 %, Puffer-Anteil 40 %, Polster auf 1,5 Saisons),
 * sobald das Polster ueber der Ruecklage mindestens eine Saison feste Einnahmen betraegt; gehalten wird der Angriff, solange es mindestens 0,6 Saisons bleiben. Eine Vorschau ueber 3 Saisons (Kasse bei voller Ausgabe) deckelt ihn:
 * traegt das Polster die Quote nicht ueber 3 Jahre, bleibt weniger Boost uebrig, und reicht es fuer keine 5 Punkte mehr, zieht sich das Team zurueck (Angriffslust wieder nach Typ). Der Rueckzug ist gedaempft: die Quote faellt je Saison um hoechstens 15 Punkte, in echter Krise um hoechstens 25.
 *
 * Nur Gehalt: die Transfer-Quote (Ablose-Topf) bleibt die Vertrauensquote. Kein harter Deckel im Sinne des Grundsatzes: 150 % ist die Grenze dessen, was Polster und Puffer tragen koennen.
 */
import type { GameState, VorstandQuoteEintrag, VorstandQuoteZeile } from "@/lib/data/olyDataTypes";
import { projectSalaryAtPlannerTarget } from "@/lib/ai/salary-projection";
import { berechneKiRuecklage, normalisiereFinanzwert } from "@/lib/finance/ki-ruecklage";
import { festeEinnahmenFuer, planbareEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { notReserveRuecklageFaktorFuer } from "@/lib/resolve/not-reserve";
import { stempleVorstandGehaltBasis, vorstandQuoteDynamischAktivFuer } from "@/lib/resolve/vorstand-gehalt-basis";

/** Untergrenze der Quote (Chris 18.11.: der Vorstand kuerzt das Gehaltsbudget hoechstens auf 75 %). */
export const QUOTE_MIN = 75;
/** Normale Quote: 100 % der festen Einnahmen. */
export const QUOTE_NORMAL = 100;
/** Hoechste GRUNDQUOTE (ohne Boost); ausserdem die Marke, bis zu der Hebel des Budget-Gespraechs ohne Boost-Deckung verschieben duerfen. */
export const QUOTE_OHNE_BOOST = 110;
/** Hoechste Quote ueberhaupt (Grundquote 100 plus 50 %: Liga 1 80 -> 120, kleine Teams 40 -> 60 bei Quote 150 %... also Gehalt 1,5 x feste Einnahmen). */
export const QUOTE_MAX = 150;
/** Daempfung: wie weit sich die Quote je Saison hoechstens bewegt (Punkte). */
export const QUOTE_SCHRITT = 10;
/** Daempfung nach unten: die Quote faellt je Saison um hoechstens so viele Punkte (Rueckzug, Chris 21.12.: Mavericks 110 -> 100 statt 80). */
export const QUOTE_FALL_SCHRITT = 15;
/** Bei echter Krise (feste Einnahmen um mehr als 20 % gefallen oder Kasse unter der Ruecklage) darf die Quote bis zu so viele Punkte fallen. */
export const QUOTE_FALL_KRISE = 25;
/** Ab dieser Grundquote gilt ein Team als gesund genug fuer den Boost. */
export const QUOTE_BOOST_AB = 90;
/** Der Boost betraegt hoechstens diesen Anteil der Grundquote (Chris 21.12.: bis zu 50 % mehr). */
export const BOOST_ANTEIL_GRUND = 0.5;
/** Auf wie viele Saisons das Polster den Mehrbetrag ueber dem Puffer tragen muss. */
export const BOOST_LAUFZEIT = 2;
/** Anteil des Puffers (Fans, Marketing, Medaillen), der den Mehrbetrag mittragen darf; der Rest bleibt fuer Gebaeude, Zinsen und schlechte Jahre. */
export const BOOST_PUFFER_ANTEIL = 0.3;
/** Wie stark die Haltung h (-1 bis +1) den Puffer-Anteil verschiebt (Punkte Anteil je h). */
export const HALTUNG_PUFFER = 0.15;
/** Wie stark die Haltung h die Laufzeit verschiebt (Saisons je h; ehrgeizig = kuerzer, sparsam = laenger). */
export const HALTUNG_LAUFZEIT = 0.75;
/** Sonderregel Sparsame mit grossem Polster: Deckung im Angriff. */
export const WUCHT_PUFFER_ANTEIL = 0.4;
export const WUCHT_LAUFZEIT = 1.5;
/** Polster (in Saisons feste Einnahmen) ab dem ein sparsames Team angreift, und Grenze, unter der es sich wieder zurueckzieht. */
export const WUCHT_POLSTER_AB = 1;
export const WUCHT_POLSTER_HALTEN = 0.6;
/** Vorschau: so viele Saisons muss das Polster die Quote bei voller Ausgabe tragen (Kasse darf nicht unter die Ruecklage fallen). */
export const WUCHT_VORSCHAU_JAHRE = 3;
/** Unterhalt und Zinsen als Anteil der festen Einnahmen (Vorschau; gleiche Annahme wie das Rechenmodell). */
export const UNTERHALT_ANTEIL = 0.03;
/** Kleinster Boost (Punkte), der einen Angriff noch lohnt; darunter zieht sich das Team zurueck. */
export const WUCHT_MIN_BOOST = 5;
/** Polster (in Saisons Gehalt), ab dem der Vorstand neutral rechnet. */
export const POLSTER_NEUTRAL = 0.3;

export type QuoteEingabe = {
  /** Vorstandsvertrauen 1 bis 10 oder null. */
  vertrauen: number | null;
  /** Kasse minus Ruecklage in C (negativ: Kasse unter der Ruecklage). */
  polsterC: number;
  /** Gehalt bei Soll-Kader in C (Massstab fuer Polster und Betriebsergebnis). */
  zielgehalt: number;
  /** Betriebsergebnis der Vorsaison in C (Kassenaenderung ohne Transfers) oder null (noch keine Vorsaison). */
  betriebsergebnisC: number | null;
  /** Finanzwert der Identitaet, 1 bis 10 (hoch = sparsam). */
  finanzwert: number;
  /** Ehrgeiz der Identitaet, 1 bis 10. */
  ehrgeiz: number;
  /** Weltfaktor der Saison (Mittel 1) oder null. */
  weltFaktor: number | null;
  feste: number;
  planbar: number;
  festeVorjahr: number | null;
  /** Wirksame Quote der Vorsaison (Punkte); ohne Vorsaison 100. */
  quoteVorher: number;
  /** Grundquote und Boost der Vorsaison, falls bekannt (sonst Grund = quoteVorher, Boost 0). */
  grundVorher?: number;
  boostVorher?: number;
  /** Griff das Team in der Vorsaison voll an (Sonderregel Sparsame mit grossem Polster)? Dann gilt die niedrigere Halte-Schwelle. */
  wuchtVorher?: boolean;
};

export type QuoteErgebnis = { punkte: number; ziel: number; boostMax: number; grund: number; boost: number; wucht: boolean; haltung: number; zeilen: VorstandQuoteZeile[] };

/** Wie viel Puffer und Polster einen Mehrbetrag ueber der Grundquote tragen. */
export type Deckung = { pufferAnteil: number; laufzeit: number };
export const DECKUNG_NORMAL: Deckung = { pufferAnteil: BOOST_PUFFER_ANTEIL, laufzeit: BOOST_LAUFZEIT };
export const DECKUNG_WUCHT: Deckung = { pufferAnteil: WUCHT_PUFFER_ANTEIL, laufzeit: WUCHT_LAUFZEIT };

const klemme = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Haltung h von -1 (sparsam, bescheiden) bis +1 (draengend, ehrgeizig) aus Ehrgeiz und Finanzwert (beide 1 bis 10; Finanzwert hoch = sparsam). Rein. */
export function haltungFuer(ehrgeiz: number, finanzwert: number): number {
  return klemme(((ehrgeiz - 5.5) / 4.5 + (5.5 - finanzwert) / 4.5) / 2, -1, 1);
}

/** Deckungsregel je Haltung: aggressive Teams tragen mehr vom Puffer mit und verteilen das Polster auf weniger Saisons, Sicherheitsteams umgekehrt. Rein. */
export function deckungFuerHaltung(haltung: number): Deckung {
  const h = klemme(haltung, -1, 1);
  return { pufferAnteil: BOOST_PUFFER_ANTEIL + HALTUNG_PUFFER * h, laufzeit: BOOST_LAUFZEIT - HALTUNG_LAUFZEIT * h };
}

/** Wie viele Quotenpunkte ueber der Grundquote Puffer und Polster tragen (ohne die 50-%-Grenze der Grundquote). 0 ohne feste Einnahmen. Rein. */
export function deckungPunkteFuer(feste: number, planbar: number, polsterC: number, deckung: Deckung = DECKUNG_NORMAL): number {
  if (!(feste > 0)) return 0;
  const puffer = Math.max(0, planbar - feste);
  const mehrbetragMax = deckung.pufferAnteil * puffer + Math.max(0, polsterC) / deckung.laufzeit;
  return (100 * mehrbetragMax) / feste;
}

/** Hoechste Quote, die zu dieser Grundquote moeglich ist: Grundquote plus der kleinste Wert aus 50 % der Grundquote, der Deckung und dem Abstand zu 150. Rein. */
export function boostGrenzeFuer(grund: number, feste: number, planbar: number, polsterC: number, deckung: Deckung = DECKUNG_NORMAL): number {
  const spielraum = Math.max(0, Math.min(BOOST_ANTEIL_GRUND * grund, deckungPunkteFuer(feste, planbar, polsterC, deckung), QUOTE_MAX - grund));
  return grund + spielraum;
}

/**
 * Vorschau-Grenze der Sonderregel: hoechste Quote, bei der die Kasse nach `jahre` Saisons voller Ausgabe nicht unter die Ruecklage faellt
 * (Polster + Jahre x (feste + Puffer - Quote x feste - Unterhalt) >= 0). Rein. 0 ohne feste Einnahmen.
 */
export function vorschauGrenzeFuer(feste: number, planbar: number, polsterC: number, jahre: number = WUCHT_VORSCHAU_JAHRE): number {
  if (!(feste > 0)) return 0;
  const puffer = Math.max(0, planbar - feste);
  return 100 * ((feste + puffer) / feste - UNTERHALT_ANTEIL + polsterC / (jahre * feste));
}

/** Die Quote aus den Eingaben (rein, ohne Spielstand). */
export function berechneQuote(e: QuoteEingabe): QuoteErgebnis {
  const zeilen: VorstandQuoteZeile[] = [];
  const gehalt = Math.max(1, e.zielgehalt);
  const polster = e.polsterC / gehalt;
  // Schutzregel 2: sind die festen Einnahmen um mehr als 10 % gefallen (schlechterer Erwartungsplatz), zaehlen Abschlaege aus Vertrauen und Betriebsergebnis nur zur Haelfte.
  const abgestuerzt = e.festeVorjahr != null && e.festeVorjahr > 0 && e.feste < 0.9 * e.festeVorjahr;
  const abschlag = (p: number) => (abgestuerzt && p < 0 ? p / 2 : p);

  const v = e.vertrauen;
  const vPunkte = v == null ? 0 : v >= 7.5 ? 5 : v >= 5 ? 0 : v >= 3 ? -10 : v >= 1.5 ? -20 : -30;
  zeilen.push({ schluessel: "vertrauen", punkte: abschlag(vPunkte), text: v == null ? "Vertrauen: kein Wert" : `Vorstandsvertrauen ${String(r1(v)).replace(".", ",")}` });

  // Das Polster kuerzt die Grundquote nur (negativ); nach oben wirkt es ueber den Boost, nie doppelt.
  const polsterPunkte = klemme(20 * (polster - POLSTER_NEUTRAL), -10, 0);
  zeilen.push({ schluessel: "polster", punkte: r1(polsterPunkte), text: `Kassenpolster ${String(r1(polster)).replace(".", ",")} Saisons Gehalt über der Rücklage` });

  const guvPunkte = e.betriebsergebnisC == null ? 0 : klemme(0.5 * ((100 * e.betriebsergebnisC) / gehalt), -10, 10);
  zeilen.push({ schluessel: "guv", punkte: abschlag(r1(guvPunkte)), text: e.betriebsergebnisC == null ? "Betriebsergebnis: noch keine Vorsaison" : `Betriebsergebnis der Vorsaison ${r1(e.betriebsergebnisC)} C` });

  // GM-Typ und Ehrgeiz heben die Grundquote nicht, sie bestimmen die Angriffslust (Anteil des tragbaren Boosts, siehe unten).
  const gm = e.finanzwert >= 7 ? -5 : e.finanzwert <= 3.5 ? 5 : 0;
  zeilen.push({ schluessel: "gm", punkte: 0, text: gm < 0 ? "GM sparsam (wenig Angriffslust)" : gm > 0 ? "GM drängend (viel Angriffslust)" : "GM ausgewogen" });

  const ehr = e.ehrgeiz >= 7 ? 5 : e.ehrgeiz <= 3.5 ? -5 : 0;
  zeilen.push({ schluessel: "ehrgeiz", punkte: 0, text: ehr > 0 ? "Team ehrgeizig (viel Angriffslust)" : ehr < 0 ? "Team bescheiden (wenig Angriffslust)" : "Ehrgeiz normal" });

  const welt = e.weltFaktor == null ? 0 : klemme(15 * (e.weltFaktor - 1), -5, 5);
  zeilen.push({ schluessel: "welt", punkte: r1(welt), text: e.weltFaktor == null ? "Weltwirtschaft: kein Wert" : `Weltwirtschaft ${String(Math.round(e.weltFaktor * 100) / 100).replace(".", ",")}` });

  let basisZiel = QUOTE_NORMAL + zeilen.reduce((x, z) => x + z.punkte, 0);
  // Schutzregel 1: Kasse unter der Ruecklage: hoechstens 90 %.
  if (e.polsterC < 0) basisZiel = Math.min(basisZiel, 90);
  basisZiel = klemme(basisZiel, QUOTE_MIN, QUOTE_OHNE_BOOST);
  // GRUNDQUOTE: folgt der Zielgrundquote in Schritten von hoechstens 10 Punkten je Saison.
  const grundVorher = klemme(e.grundVorher ?? e.quoteVorher, QUOTE_MIN, QUOTE_MAX);
  const boostVorher = Math.max(0, e.boostVorher ?? 0);
  const grund = klemme(basisZiel, grundVorher - QUOTE_SCHRITT, grundVorher + QUOTE_SCHRITT);
  // BOOST auf der Grundquote: nur ein gesundes Team, nur soweit Puffer und Polster tragen, Anteil nach Angriffslust.
  const lustTyp = klemme(0.5 + (ehr + gm) / 20, 0, 1);
  const gesund = basisZiel >= QUOTE_BOOST_AB && e.polsterC > 0 && !abgestuerzt;
  // HALTUNG: wie viel Puffer und Polster dieses Team fuer hohe Prozente braucht (aggressiv weniger, sicherheitsbewusst mehr).
  const haltung = haltungFuer(e.ehrgeiz, e.finanzwert);
  let grenze = boostGrenzeFuer(grund, e.feste, e.planbar, e.polsterC, deckungFuerHaltung(haltung));
  let lust = lustTyp;
  // SONDERREGEL: sparsamer GM-Typ mit grossem Polster greift voll an, soweit die Vorschau ueber mehrere Saisons traegt; sonst Rueckzug.
  let wucht = false;
  if (gesund && gm < 0 && e.feste > 0) {
    const schwelle = e.wuchtVorher ? WUCHT_POLSTER_HALTEN : WUCHT_POLSTER_AB;
    if (e.polsterC >= schwelle * e.feste) {
      const wuchtGrenze = Math.min(boostGrenzeFuer(grund, e.feste, e.planbar, e.polsterC, DECKUNG_WUCHT), vorschauGrenzeFuer(e.feste, e.planbar, e.polsterC));
      if (wuchtGrenze - grund >= WUCHT_MIN_BOOST) {
        wucht = true;
        grenze = Math.max(grenze, wuchtGrenze);
        lust = 1;
      }
    }
  }
  const spielraum = grenze - grund;
  const boostZiel = gesund ? lust * spielraum : 0;
  // Waechst nur schrittweise, faellt sofort (Krise, Polster verbraucht): dann gilt wieder die Grundquote.
  // Insgesamt steigt die Quote je Saison um hoechstens 10 Punkte (Grundquote und Boost zusammen).
  const boost = Math.max(0, Math.min(boostZiel, boostVorher + QUOTE_SCHRITT, e.quoteVorher + QUOTE_SCHRITT - grund));
  // RUECKZUG GEDAEMPFT: die Quote faellt je Saison um hoechstens 15 Punkte, in echter Krise (feste Einnahmen -20 % oder Kasse unter der Ruecklage) um hoechstens 25. Der Rest des Boosts bleibt stehen und
  // laeuft ueber die naechsten Saisons aus (Boost = Quote minus Grundquote).
  const krise = e.polsterC < 0 || (e.festeVorjahr != null && e.festeVorjahr > 0 && e.feste < 0.8 * e.festeVorjahr);
  const fallGrenze = e.quoteVorher - (krise ? QUOTE_FALL_KRISE : QUOTE_FALL_SCHRITT);
  const gedaempft = Math.max(grund + boost, fallGrenze);
  const punkte = klemme(gedaempft, QUOTE_MIN, QUOTE_MAX);
  const boostWirksam = Math.max(boost, punkte - grund);
  if (boostWirksam > boost + 1e-9) zeilen.push({ schluessel: "boost", punkte: r1(boostWirksam), text: `Boost läuft gedämpft aus (höchstens ${krise ? QUOTE_FALL_KRISE : QUOTE_FALL_SCHRITT} Punkte weniger je Saison)` });
  else if (boost > 0) zeilen.push({ schluessel: "boost", punkte: r1(boost), text: wucht ? `Großes Polster: voller Angriff (Vorschau trägt bis ${Math.round(grenze)} %)` : `Boost aus dem Polster (trägt bis ${Math.round(grenze)} %, Angriffslust ${Math.round(lust * 100)} %)` });
  return { punkte: r1(punkte), ziel: r1(basisZiel + boostZiel), boostMax: r1(grenze), grund: r1(grund), boost: r1(boostWirksam), wucht: wucht && boost > 0, haltung: r1(haltung), zeilen };
}

/** Wirksame Quote dieses Teams in der laufenden Saison (Punkte) samt Zerlegung; `null`, wenn die Regel nicht gilt oder noch nichts eingefroren ist (dann gilt die Vertrauensquote). */
export function vorstandQuoteFuer(gameState: GameState, teamId: string): VorstandQuoteEintrag | null {
  if (!vorstandQuoteDynamischAktivFuer(gameState)) return null;
  const e = gameState.seasonState?.vorstandQuote?.[teamId];
  if (!e || e.seasonId !== gameState.season?.id) return null;
  return e;
}

function saisonNummer(gameState: GameState): number {
  const m = /(\d+)\s*$/.exec(gameState.season?.id ?? "");
  return m ? Number(m[1]) : 1;
}

/** Die Eingaben eines Teams aus dem Spielstand (liest nur). */
export function quoteEingabeFuer(gameState: GameState, teamId: string, vorjahr: VorstandQuoteEintrag | null): QuoteEingabe {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const kasse = team?.cash ?? 0;
  const gehaltsSumme = gameState.rosters.filter((r) => r.teamId === teamId).reduce((x, r) => x + (r.salary ?? 0), 0);
  const zielgehalt = projectSalaryAtPlannerTarget({ gameState, teamId, currentSalary: gehaltsSumme });
  const ruecklage = berechneKiRuecklage({ finances: identity?.finances, budget: 0, zielgehalt, saison: Math.max(2, saisonNummer(gameState)), faktor: notReserveRuecklageFaktorFuer(gameState) }).ruecklage;
  let betriebsergebnisC: number | null = null;
  if (vorjahr) {
    let kaeufe = 0;
    let verkaeufe = 0;
    for (const t of gameState.transferHistory ?? []) {
      if (t.seasonId !== vorjahr.seasonId) continue;
      if (t.transferType === "buy" && t.toTeamId === teamId) kaeufe += t.fee + (t.handgeld ?? 0);
      else if (t.transferType === "sell" && t.fromTeamId === teamId) verkaeufe += t.netCashImpact ?? t.fee;
    }
    // Der geplante Boost der Vorsaison (Mehrkosten ueber der Grundquote) wird dem Team nicht als schlechtes Ergebnis angelastet.
    betriebsergebnisC = kasse - vorjahr.kasse + kaeufe - verkaeufe + ((vorjahr.boost ?? 0) / 100) * vorjahr.festeEinnahmen;
  }
  const faktor = gameState.seasonState?.seasonEconomyFactors?.find((f) => f.seasonId === gameState.season?.id)?.factor;
  const vertrauen = gameState.seasonState?.boardConfidence?.[teamId]?.value;
  return {
    vertrauen: typeof vertrauen === "number" && Number.isFinite(vertrauen) ? vertrauen : null,
    polsterC: kasse - ruecklage,
    zielgehalt,
    betriebsergebnisC,
    finanzwert: normalisiereFinanzwert(identity?.finances),
    ehrgeiz: normalisiereFinanzwert(identity?.ambition),
    weltFaktor: typeof faktor === "number" && Number.isFinite(faktor) ? faktor : null,
    feste: festeEinnahmenFuer(gameState, teamId),
    planbar: planbareEinnahmenFuer(gameState, teamId),
    festeVorjahr: vorjahr?.festeEinnahmen ?? null,
    quoteVorher: vorjahr?.punkte ?? QUOTE_NORMAL,
    grundVorher: vorjahr?.grund ?? vorjahr?.punkte ?? QUOTE_NORMAL,
    boostVorher: vorjahr?.boost ?? 0,
    wuchtVorher: vorjahr?.wucht ?? false,
  };
}

/**
 * SAISONSTART: friert die Quote jedes Teams fuer die laufende Saison ein (rein, idempotent: ein Team mit Eintrag dieser Saison bleibt unberuehrt). Saison 1 rechnet nicht (Draft-Kasse,
 * noch keine Vorsaison): dort gilt die Vertrauensquote wie bisher. Greift nur mit der Marke der dynamischen Quote.
 */
export function friereVorstandQuoteEin<T extends GameState>(gameState: T): T {
  if (!gameState?.seasonState || !gameState.season?.id || !gameState.teams?.length) return gameState;
  if (!vorstandQuoteDynamischAktivFuer(gameState)) return gameState;
  if (saisonNummer(gameState) < 2) return gameState;
  const bestand = gameState.seasonState.vorstandQuote ?? {};
  const fehlen = gameState.teams.filter((t) => bestand[t.teamId]?.seasonId !== gameState.season.id);
  if (!fehlen.length) return gameState;
  const neu: Record<string, VorstandQuoteEintrag> = { ...bestand };
  for (const t of fehlen) {
    const alt = bestand[t.teamId] ?? null;
    const e = quoteEingabeFuer(gameState, t.teamId, alt);
    if (!(e.feste > 0)) continue;
    const q = berechneQuote(e);
    neu[t.teamId] = {
      seasonId: gameState.season.id,
      punkte: q.punkte,
      ziel: q.ziel,
      boostMax: q.boostMax,
      grund: q.grund,
      boost: q.boost,
      wucht: q.wucht,
      zeilen: q.zeilen,
      kasse: t.cash ?? 0,
      festeEinnahmen: e.feste,
      vorjahr: alt ? { seasonId: alt.seasonId, punkte: alt.punkte, kasse: alt.kasse, festeEinnahmen: alt.festeEinnahmen } : null,
    };
  }
  return { ...gameState, seasonState: { ...gameState.seasonState, vorstandQuote: neu } };
}

/** Stempel der Gehalt-nach-Einnahmen-Regel UND Einfrieren der Quote (ein Schritt in den Lade- und Spieltag-Ketten; idempotent). Reihenfolge: erst Stempel, dann Quote. */
export function stempleVorstandGehaltBasisMitQuote<T extends GameState>(gameState: T): T {
  return friereVorstandQuoteEin(stempleVorstandGehaltBasis(gameState));
}
