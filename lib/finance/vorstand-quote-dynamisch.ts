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
 * waechst um hoechstens 10 Punkte je Saison und FAELLT SOFORT WEG, sobald das Team nicht mehr gesund ist oder das Polster ihn nicht mehr traegt; dann gilt wieder die Grundquote.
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
/** Ab dieser Grundquote gilt ein Team als gesund genug fuer den Boost. */
export const QUOTE_BOOST_AB = 90;
/** Der Boost betraegt hoechstens diesen Anteil der Grundquote (Chris 21.12.: bis zu 50 % mehr). */
export const BOOST_ANTEIL_GRUND = 0.5;
/** Auf wie viele Saisons das Polster den Mehrbetrag ueber dem Puffer tragen muss. */
export const BOOST_LAUFZEIT = 2;
/** Anteil des Puffers (Fans, Marketing, Medaillen), der den Mehrbetrag mittragen darf; der Rest bleibt fuer Gebaeude, Zinsen und schlechte Jahre. */
export const BOOST_PUFFER_ANTEIL = 0.3;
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
};

export type QuoteErgebnis = { punkte: number; ziel: number; boostMax: number; grund: number; boost: number; zeilen: VorstandQuoteZeile[] };

const klemme = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Wie viele Quotenpunkte ueber der Grundquote Puffer und Polster tragen (ohne die 50-%-Grenze der Grundquote). 0 ohne feste Einnahmen. Rein. */
export function deckungPunkteFuer(feste: number, planbar: number, polsterC: number): number {
  if (!(feste > 0)) return 0;
  const puffer = Math.max(0, planbar - feste);
  const mehrbetragMax = BOOST_PUFFER_ANTEIL * puffer + Math.max(0, polsterC) / BOOST_LAUFZEIT;
  return (100 * mehrbetragMax) / feste;
}

/** Hoechste Quote, die zu dieser Grundquote moeglich ist: Grundquote plus der kleinste Wert aus 50 % der Grundquote, der Deckung und dem Abstand zu 150. Rein. */
export function boostGrenzeFuer(grund: number, feste: number, planbar: number, polsterC: number): number {
  const spielraum = Math.max(0, Math.min(BOOST_ANTEIL_GRUND * grund, deckungPunkteFuer(feste, planbar, polsterC), QUOTE_MAX - grund));
  return grund + spielraum;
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
  const lust = klemme(0.5 + (ehr + gm) / 20, 0, 1);
  const gesund = basisZiel >= QUOTE_BOOST_AB && e.polsterC > 0 && !abgestuerzt;
  const grenze = boostGrenzeFuer(grund, e.feste, e.planbar, e.polsterC);
  const spielraum = grenze - grund;
  const boostZiel = gesund ? lust * spielraum : 0;
  // Waechst nur schrittweise, faellt sofort (Krise, Polster verbraucht): dann gilt wieder die Grundquote.
  // Insgesamt steigt die Quote je Saison um hoechstens 10 Punkte (Grundquote und Boost zusammen).
  const boost = Math.max(0, Math.min(boostZiel, boostVorher + QUOTE_SCHRITT, e.quoteVorher + QUOTE_SCHRITT - grund));
  if (boost > 0) zeilen.push({ schluessel: "boost", punkte: r1(boost), text: `Boost aus dem Polster (trägt bis ${Math.round(grenze)} %, Angriffslust ${Math.round(lust * 100)} %)` });
  const punkte = klemme(grund + boost, QUOTE_MIN, QUOTE_MAX);
  return { punkte: r1(punkte), ziel: r1(basisZiel + boostZiel), boostMax: r1(grenze), grund: r1(grund), boost: r1(boost), zeilen };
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
