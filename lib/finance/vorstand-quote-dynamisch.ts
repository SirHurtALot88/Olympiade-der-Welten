/**
 * VORSTAND: DYNAMISCHE GEHALTSQUOTE MIT POLSTER-BONUS (21.12.; Stempel-Marke `vorstandGehaltBasis.quote = "dynamisch"`, Doku `docs/regeln/vorstand-gehalt-basis.md`, Bericht `/mnt/project-files/gehalt-analyse/polster-haltung-21-12.md`).
 *
 * Chris 21.12.: Das Gehaltsbudget ergibt sich aus dem, was ein Team einnimmt, und einem Teil des Cashs auf dem Konto. CASH ZUERST, ROLLIEREND: Es wird nicht ueber mehrere Saisons geplant. Jede Saison gilt
 *   Gehaltsrahmen = Grundbudget (Grundquote aus Vertrauen x feste Einnahmen) + Anteil x aktuelles Polster ueber der Ruecklage.
 * Der naechste Saisonstart rechnet mit dem dann vorhandenen Polster neu: Mehreinnahmen (bessere Platzierung, Medaillen, Fans) heben das Polster und damit den Rahmen, Verluste senken ihn, ganz von selbst.
 *
 * GRUNDQUOTE G = 100 + Vertrauen (-30 bis +5) + Kassenpolster (nur kuerzend) + Betriebsergebnis der Vorsaison (+-10) + Weltwirtschaft (+-5), 75 bis 110, je Saison hoechstens 10 Punkte Bewegung. Sie ist der Boden.
 * POLSTER-BONUS (Punkte der festen Einnahmen) = 100 x Anteil x Polster / feste Einnahmen. Nur fuer gesunde Teams (Grundquote ab 90, Polster ueber der Ruecklage, feste Einnahmen nicht eingebrochen).
 * ANTEIL nach Haltung h (-1 sparsam und bescheiden bis +1 draengend und ehrgeizig, aus Ehrgeiz und Finanzwert der Identitaet): aggressiv 50 %, normal 33 %, Sicherheit 15 %, dazwischen linear
 * (`polsterAnteilFuerHaltung`; die Haltung erreicht die Enden schon bei 0,6, damit typische Profile wie 8/3 und 2/10 die genannten Marken treffen).
 * SONDERREGEL CASH CREATORS (Team `C-C`, Chris 21.12.: wegen ihrer Taktik; Ehrgeiz 2, Finanzwert 10): greifen mit 50 % an, sobald das Polster mindestens eine Saison feste Einnahmen betraegt und sie gesund sind
 * (kein negatives Betriebsergebnis der Vorsaison, keine Krise), und halten den Anteil, solange es mindestens 0,6 Saisons bleiben; sonst gilt wie bei der Sicherheit 15 %. Andere sparsame Teams bleiben bei 15 %.
 * NOTBREMSE: der Rahmen betraegt hoechstens das Doppelte des Grundbudgets (Quote hoechstens 2 x G). Eine feste +50-%-Grenze gibt es nicht mehr.
 * RUECKZUG gedaempft: sinkt der Rahmen (Polster verbraucht, Einnahmen weg), faellt die Quote je Saison um hoechstens 15 Punkte, in echter Krise um 25. Laufende Vertraege bleiben; ein sinkender Rahmen heisst abbauen
 * ueber Verkauf oder Nichtverlaengern. Der Anstieg ist dagegen nicht gedaempft: das Polster selbst ist die Bremse.
 *
 * Nur Gehalt: die Transfer-Quote (Ablose-Topf) bleibt die Vertrauensquote.
 */
import type { GameState, VorstandQuoteEintrag, VorstandQuoteZeile } from "@/lib/data/olyDataTypes";
import { projectSalaryAtPlannerTarget } from "@/lib/ai/salary-projection";
import { berechneKiRuecklage, normalisiereFinanzwert } from "@/lib/finance/ki-ruecklage";
import { festeEinnahmenFuer, planbareEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { barBezahltBeiKauf, ratenGebuchtInSaison } from "@/lib/finance/abloese-raten";
import { notReserveRuecklageFaktorFuer } from "@/lib/resolve/not-reserve";
import { getLeagueOf } from "@/lib/season/league-split";
import { stempleVorstandGehaltBasis, vorstandQuoteDynamischAktivFuer } from "@/lib/resolve/vorstand-gehalt-basis";

/** Das Team der Sonderregel (Angriff bei grossem Polster): die Cash Creators. */
export const SONDERREGEL_TEAM_ID = "C-C";

/** Untergrenze der Quote (Chris 18.11.: der Vorstand kuerzt das Gehaltsbudget hoechstens auf 75 %). */
export const QUOTE_MIN = 75;
/** Normale Quote: 100 % der festen Einnahmen. */
export const QUOTE_NORMAL = 100;
/** Hoechste GRUNDQUOTE (ohne Bonus); ausserdem die Marke, bis zu der Hebel des Budget-Gespraechs ohne Polster-Bonus verschieben duerfen. */
export const QUOTE_OHNE_BOOST = 110;
/** Notbremse (Chris 21.12.): der Gehaltsrahmen betraegt hoechstens das Doppelte des Grundbudgets, also Quote hoechstens 2 x Grundquote. */
export const NOTBREMSE_FAKTOR = 2;
/** Daempfung der GRUNDQUOTE: sie bewegt sich je Saison um hoechstens so viele Punkte. */
export const QUOTE_SCHRITT = 10;
/** Daempfung nach unten: die Quote faellt je Saison um hoechstens so viele Punkte (Rueckzug, Chris 21.12.: Mavericks 110 -> 100 statt 80). */
export const QUOTE_FALL_SCHRITT = 15;
/** Bei echter Krise (feste Einnahmen um mehr als 20 % gefallen oder Kasse unter der Ruecklage) darf die Quote bis zu so viele Punkte fallen. */
export const QUOTE_FALL_KRISE = 25;
/** Ab dieser Grundquote gilt ein Team als gesund genug fuer den Polster-Bonus. */
export const QUOTE_BOOST_AB = 90;
/** Anteil des Polsters ueber der Ruecklage, den der Vorstand je Saison zusaetzlich freigibt: aggressiv, normal, Sicherheit (Chris 21.12., Vorschlag). */
export const ANTEIL_AGGRESSIV = 0.5;
export const ANTEIL_NORMAL = 0.33;
export const ANTEIL_SICHERHEIT = 0.15;
/** Haltung, ab der die Enden der Anteil-Skala erreicht sind (typische Profile 8/3 und 2/10 treffen so die Marken 50 % bzw. 15 %). */
export const HALTUNG_SKALA = 0.6;
/** Sonderregel Sparsame mit grossem Polster: Anteil im Angriff. */
export const WUCHT_ANTEIL = 0.5;
/** Polster (in Saisons feste Einnahmen) ab dem ein sparsames Team angreift, und Grenze, unter der es sich wieder zurueckzieht. */
export const WUCHT_POLSTER_AB = 1;
export const WUCHT_POLSTER_HALTEN = 0.6;
/** Unterhalt und Zinsen als Anteil der festen Einnahmen (nur Rechenmodell). */
export const UNTERHALT_ANTEIL = 0.03;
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
  /** Sonderregel-Team (nur die Cash Creators, Chris 21.12.: wegen ihrer Taktik): greift bei grossem Polster mit 50 % an. Andere sparsame Teams bleiben bei 15 %. */
  sonderAngriff?: boolean;
  /** Aufsteiger: das Team spielt zum ersten Mal nach dem Aufstieg in der hoeheren Liga (nur diese Saison: Polster-Anteil wie aggressiv). */
  aufsteiger?: boolean;
};

export type QuoteErgebnis = { punkte: number; ziel: number; boostMax: number; grund: number; boost: number; wucht: boolean; haltung: number; zeilen: VorstandQuoteZeile[] };

const klemme = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Haltung h von -1 (sparsam, bescheiden) bis +1 (draengend, ehrgeizig) aus Ehrgeiz und Finanzwert (beide 1 bis 10; Finanzwert hoch = sparsam). Rein. */
export function haltungFuer(ehrgeiz: number, finanzwert: number): number {
  return klemme(((ehrgeiz - 5.5) / 4.5 + (5.5 - finanzwert) / 4.5) / 2, -1, 1);
}

/** Anteil des Polsters, der je Saison zusaetzlich freigegeben wird: Sicherheit 15 %, normal 33 %, aggressiv 50 %, dazwischen linear. Rein. */
export function polsterAnteilFuerHaltung(haltung: number): number {
  const h = klemme(haltung / HALTUNG_SKALA, -1, 1);
  return h >= 0 ? ANTEIL_NORMAL + (ANTEIL_AGGRESSIV - ANTEIL_NORMAL) * h : ANTEIL_NORMAL + (ANTEIL_NORMAL - ANTEIL_SICHERHEIT) * h;
}

/** Obergrenze der Quote (Notbremse): das Doppelte der Grundquote. Rein. */
export function quoteObergrenzeFuer(grund: number): number {
  return NOTBREMSE_FAKTOR * grund;
}

/** Polster-Bonus in Quotenpunkten: 100 x Anteil x Polster / feste Einnahmen, hoechstens die Notbremse (Grundquote noch einmal). 0 ohne feste Einnahmen oder Polster. Rein. */
export function polsterBonusFuer(grund: number, feste: number, polsterC: number, anteil: number): number {
  if (!(feste > 0) || !(polsterC > 0)) return 0;
  return Math.min((100 * anteil * polsterC) / feste, quoteObergrenzeFuer(grund) - grund);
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

  // GM-Typ und Ehrgeiz heben die Grundquote nicht, sie bestimmen den Anteil am Polster (Haltung, siehe unten).
  const gm = e.finanzwert >= 7 ? -5 : e.finanzwert <= 3.5 ? 5 : 0;
  zeilen.push({ schluessel: "gm", punkte: 0, text: gm < 0 ? "GM sparsam (kleiner Anteil am Polster)" : gm > 0 ? "GM drängend (großer Anteil am Polster)" : "GM ausgewogen" });

  const ehr = e.ehrgeiz >= 7 ? 5 : e.ehrgeiz <= 3.5 ? -5 : 0;
  zeilen.push({ schluessel: "ehrgeiz", punkte: 0, text: ehr > 0 ? "Team ehrgeizig (großer Anteil am Polster)" : ehr < 0 ? "Team bescheiden (kleiner Anteil am Polster)" : "Ehrgeiz normal" });

  const welt = e.weltFaktor == null ? 0 : klemme(15 * (e.weltFaktor - 1), -5, 5);
  zeilen.push({ schluessel: "welt", punkte: r1(welt), text: e.weltFaktor == null ? "Weltwirtschaft: kein Wert" : `Weltwirtschaft ${String(Math.round(e.weltFaktor * 100) / 100).replace(".", ",")}` });

  let basisZiel = QUOTE_NORMAL + zeilen.reduce((x, z) => x + z.punkte, 0);
  // Schutzregel 1: Kasse unter der Ruecklage: hoechstens 90 %.
  if (e.polsterC < 0) basisZiel = Math.min(basisZiel, 90);
  basisZiel = klemme(basisZiel, QUOTE_MIN, QUOTE_OHNE_BOOST);
  // GRUNDQUOTE: folgt der Zielgrundquote in Schritten von hoechstens 10 Punkten je Saison.
  const grundVorher = klemme(e.grundVorher ?? e.quoteVorher, QUOTE_MIN, QUOTE_OHNE_BOOST);
  const grund = klemme(basisZiel, grundVorher - QUOTE_SCHRITT, grundVorher + QUOTE_SCHRITT);
  const gesund = basisZiel >= QUOTE_BOOST_AB && e.polsterC > 0 && !abgestuerzt;

  // POLSTER-BONUS (Cash zuerst, rollierend): Anteil des Polsters ueber der Ruecklage, JEDE Saison neu aus dem Polster dieses Saisonstarts.
  const haltung = haltungFuer(e.ehrgeiz, e.finanzwert);
  let anteil = polsterAnteilFuerHaltung(haltung);
  let wucht = false;
  // SONDERREGEL (nur Cash Creators): grosses Polster, gesund -> 50 % (sonst wie Sicherheit); gehalten bis 0,6 Saisons feste Einnahmen.
  // Nur fuer die Cash Creators und nur im gesunden Zustand: kein Angriff direkt nach einem schlechten Jahr (Betriebsergebnis der Vorsaison unter 0) oder in der Krise.
  if (gesund && e.sonderAngriff === true && (e.betriebsergebnisC == null || e.betriebsergebnisC >= 0) && e.feste > 0) {
    const schwelle = e.wuchtVorher ? WUCHT_POLSTER_HALTEN : WUCHT_POLSTER_AB;
    if (e.polsterC >= schwelle * e.feste) {
      wucht = true;
      anteil = Math.max(anteil, WUCHT_ANTEIL);
    }
  }
  // AUFSTEIGER: im ersten Jahr nach dem Aufstieg gibt der Vorstand wie bei einem aggressiven Team (Chris 21.12.: Klasse halten ist ein gutes Investment).
  const aufsteiger = gesund && e.aufsteiger === true;
  if (aufsteiger) anteil = Math.max(anteil, ANTEIL_AGGRESSIV);
  const bonusZiel = gesund ? polsterBonusFuer(grund, e.feste, e.polsterC, anteil) : 0;
  // RUECKZUG GEDAEMPFT: sinkt der Rahmen, faellt die Quote je Saison um hoechstens 15 Punkte, in echter Krise (feste Einnahmen -20 % oder Kasse unter der Ruecklage) um hoechstens 25.
  // Der Anstieg ist nicht gedaempft: das Polster selbst ist die Bremse. NOTBREMSE: nie ueber dem Doppelten des Grundbudgets.
  const krise = e.polsterC < 0 || (e.festeVorjahr != null && e.festeVorjahr > 0 && e.feste < 0.8 * e.festeVorjahr);
  const fallGrenze = e.quoteVorher - (krise ? QUOTE_FALL_KRISE : QUOTE_FALL_SCHRITT);
  const oben = quoteObergrenzeFuer(grund);
  const punkte = klemme(Math.max(grund + bonusZiel, fallGrenze), QUOTE_MIN, oben);
  const bonusWirksam = Math.max(0, punkte - grund);
  if (bonusWirksam > bonusZiel + 1e-9) zeilen.push({ schluessel: "boost", punkte: r1(bonusWirksam), text: `Bonus läuft gedämpft aus (höchstens ${krise ? QUOTE_FALL_KRISE : QUOTE_FALL_SCHRITT} Punkte weniger je Saison)` });
  else if (bonusWirksam > 0) zeilen.push({ schluessel: "boost", punkte: r1(bonusWirksam), text: `${aufsteiger ? "Aufsteiger: " : wucht ? "Großes Polster: " : ""}${Math.round(anteil * 100)} % des Polsters über der Rücklage (${String(r1(e.polsterC)).replace(".", ",")} C)` });
  return { punkte: r1(punkte), ziel: r1(grund + bonusZiel), boostMax: r1(Math.min(grund + bonusZiel, oben)), grund: r1(grund), boost: r1(bonusWirksam), wucht: wucht && bonusWirksam > 0, haltung: r1(haltung), zeilen };
}

/** Wirksame Quote dieses Teams in der laufenden Saison (Punkte) samt Zerlegung; `null`, wenn die Regel nicht gilt oder noch nichts eingefroren ist (dann gilt die Vertrauensquote). */
export function vorstandQuoteFuer(gameState: GameState, teamId: string): VorstandQuoteEintrag | null {
  if (!vorstandQuoteDynamischAktivFuer(gameState)) return null;
  const e = gameState.seasonState?.vorstandQuote?.[teamId];
  if (!e || e.seasonId !== gameState.season?.id) return null;
  return e;
}

function ligaZahl(gameState: GameState, teamId: string): 1 | 2 {
  return getLeagueOf(gameState, teamId) === "liga2" ? 2 : 1;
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
      if (t.transferType === "buy" && t.toTeamId === teamId) kaeufe += barBezahltBeiKauf(t) + (t.handgeld ?? 0);
      else if (t.transferType === "sell" && t.fromTeamId === teamId) verkaeufe += t.netCashImpact ?? t.fee;
    }
    // ABLOESE-RATEN (21.12.): gebuchte Raten der Vorsaison sind Kauf- bzw. Verkaufsgeld wie die Anzahlung.
    const raten = ratenGebuchtInSaison(gameState, teamId, vorjahr.seasonId);
    kaeufe += raten.ausgabe;
    verkaeufe += raten.erloes;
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
    sonderAngriff: teamId === SONDERREGEL_TEAM_ID,
    // Aufsteiger: Vorjahr Liga 2, jetzt Liga 1 (Liga am Eintrag der Vorsaison).
    aufsteiger: vorjahr?.liga === 2 && ligaZahl(gameState, teamId) === 1,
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
      liga: ligaZahl(gameState, t.teamId),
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
