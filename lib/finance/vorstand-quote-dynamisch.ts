/**
 * VORSTAND: DYNAMISCHE GEHALTSQUOTE MIT BOOST (21.12.; Stempel-Marke `vorstandGehaltBasis.quote = "dynamisch"`, Doku `docs/regeln/vorstand-gehalt-basis.md`, Bericht `/mnt/project-files/gehalt-analyse/vorstand-feste-einnahmen-und-quote-21-12.md`).
 *
 * Chris 21.12.: Das Gehaltsbudget ergibt sich aus dem, was ein Team einnimmt, und einem Teil des Cashs auf dem Konto. 110 % sind nicht das absolute Maximum, sondern das vorlaeufige:
 * ist die Ruecklage gedeckt und viel Cash da, darf der Vorstand bis zu 50 % mehr freigeben (Liga 1: 80 -> 120). Es gibt also Kuerzungen UND Boosts.
 *
 * Jede Saison (zum Saisonstart, nie mittendrin) rechnet der Vorstand je Team eine ZIELQUOTE Q* = 100 + sechs Zu- und Abschlaege (Punkte): Vertrauen, Kassenpolster, Betriebsergebnis der
 * Vorsaison, GM-Typ (Finanzwert der Identitaet), Ehrgeiz, Weltwirtschaft. Die wirksame Quote folgt Q* nur in Schritten von hoechstens 10 Punkten je Saison (Daempfung).
 *
 * BOOST-REGEL (Quote ueber 110; nur gesunde Teams, Anteil nach Angriffslust aus Ehrgeiz und GM-Typ): die Mehrkosten ueber den festen Einnahmen tragen zur Haelfte der Puffer (Fans, Marketing, Medaillen) und sonst das Polster ueber der Ruecklage, verteilt auf
 * `BOOST_LAUFZEIT` = 2 Saisons: Mehrbetrag_max = 0,5 x Puffer + Polster / 2. Daraus folgt die Boost-Grenze `boostMax` (nie ueber 150 %). Ein Boost laeuft so nie auf Pump: schrumpft das
 * Polster, faellt die Grenze, und die Quote faellt mit (auch ohne Daempfung, der Boost ist immer gedeckt).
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
/** Bis hierher ohne Polster-Pruefung (der Puffer traegt die 10 %, wie die harte Sperre bisher). */
export const QUOTE_OHNE_BOOST = 110;
/** Hoechste Quote ueberhaupt: 50 % mehr als die festen Einnahmen (Chris 21.12.: Liga 1 80 -> 120, kleine Teams 40 -> 60). */
export const QUOTE_MAX = 150;
/** Daempfung: wie weit sich die Quote je Saison hoechstens bewegt (Punkte). */
export const QUOTE_SCHRITT = 10;
/** Ab diesem Basis-Ziel gilt ein Team als gesund genug fuer den Boost. */
export const QUOTE_BOOST_AB = 105;
/** Auf wie viele Saisons das Polster den Mehrbetrag ueber dem Puffer tragen muss. */
export const BOOST_LAUFZEIT = 2;
/** Anteil des Puffers (Fans, Marketing, Medaillen), der den Mehrbetrag mittragen darf; der Rest bleibt fuer Gebaeude, Zinsen und schlechte Jahre. */
export const BOOST_PUFFER_ANTEIL = 0.5;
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
};

export type QuoteErgebnis = { punkte: number; ziel: number; boostMax: number; zeilen: VorstandQuoteZeile[] };

const klemme = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Die Boost-Grenze in Punkten: so viel Quote tragen Puffer und Polster. 100 und darunter heisst: kein Boost moeglich; nie ueber `QUOTE_MAX`. Rein. */
export function boostGrenzeFuer(feste: number, planbar: number, polsterC: number): number {
  if (!(feste > 0)) return QUOTE_NORMAL;
  const puffer = Math.max(0, planbar - feste);
  const mehrbetragMax = BOOST_PUFFER_ANTEIL * puffer + Math.max(0, polsterC) / BOOST_LAUFZEIT;
  return klemme(QUOTE_NORMAL + (100 * mehrbetragMax) / feste, QUOTE_NORMAL, QUOTE_MAX);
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

  const polsterPunkte = klemme(20 * (polster - POLSTER_NEUTRAL), -10, 10);
  zeilen.push({ schluessel: "polster", punkte: r1(polsterPunkte), text: `Kassenpolster ${String(r1(polster)).replace(".", ",")} Saisons Gehalt über der Rücklage` });

  const guvPunkte = e.betriebsergebnisC == null ? 0 : klemme(0.5 * ((100 * e.betriebsergebnisC) / gehalt), -10, 10);
  zeilen.push({ schluessel: "guv", punkte: abschlag(r1(guvPunkte)), text: e.betriebsergebnisC == null ? "Betriebsergebnis: noch keine Vorsaison" : `Betriebsergebnis der Vorsaison ${r1(e.betriebsergebnisC)} C` });

  const gm = e.finanzwert >= 7 ? -5 : e.finanzwert <= 3.5 ? 5 : 0;
  zeilen.push({ schluessel: "gm", punkte: gm, text: gm < 0 ? "GM sparsam" : gm > 0 ? "GM drängend" : "GM ausgewogen" });

  const ehr = e.ehrgeiz >= 7 ? (polster > POLSTER_NEUTRAL ? 5 : 0) : e.ehrgeiz <= 3.5 ? -5 : 0;
  zeilen.push({ schluessel: "ehrgeiz", punkte: ehr, text: ehr > 0 ? "Team ehrgeizig" : ehr < 0 ? "Team bescheiden" : "Ehrgeiz normal" });

  const welt = e.weltFaktor == null ? 0 : klemme(15 * (e.weltFaktor - 1), -5, 5);
  zeilen.push({ schluessel: "welt", punkte: r1(welt), text: e.weltFaktor == null ? "Weltwirtschaft: kein Wert" : `Weltwirtschaft ${String(Math.round(e.weltFaktor * 100) / 100).replace(".", ",")}` });

  let basisZiel = QUOTE_NORMAL + zeilen.reduce((x, z) => x + z.punkte, 0);
  // Schutzregel 1: Kasse unter der Ruecklage: hoechstens 90 %.
  if (e.polsterC < 0) basisZiel = Math.min(basisZiel, 90);
  basisZiel = klemme(basisZiel, QUOTE_MIN, QUOTE_OHNE_BOOST);
  const boostMax = boostGrenzeFuer(e.feste, e.planbar, e.polsterC);
  // BOOST: nur ein gesundes Team (Basis-Ziel ab 105, Vertrauen mindestens normal, feste Einnahmen nicht um mehr als 10 % gefallen) nutzt Polster und Puffer ueber 110 %. Wie viel vom Tragbaren der Vorstand freigibt, haengt von
  // der Angriffslust ab: ehrgeizig und draengend 100 %, normal 50 %, bescheiden und sparsam 0 %.
  const lust = klemme(0.5 + (ehr + gm) / 20, 0, 1);
  const gesund = basisZiel >= QUOTE_BOOST_AB && (e.vertrauen == null || e.vertrauen >= 5) && !abgestuerzt;
  const boostPunkte = gesund && boostMax > QUOTE_OHNE_BOOST ? lust * (boostMax - QUOTE_OHNE_BOOST) : 0;
  if (boostPunkte > 0) zeilen.push({ schluessel: "boost", punkte: r1(boostPunkte), text: `Boost aus dem Polster (trägt bis ${Math.round(boostMax)} %, Angriffslust ${Math.round(lust * 100)} %)` });
  const grenze = Math.max(QUOTE_OHNE_BOOST, boostMax);
  const ziel = klemme(basisZiel + boostPunkte, QUOTE_MIN, grenze);
  const vorher = klemme(e.quoteVorher, QUOTE_MIN, QUOTE_MAX);
  let punkte = klemme(ziel, vorher - QUOTE_SCHRITT, vorher + QUOTE_SCHRITT);
  // Der Boost ist immer gedeckt: sinkt die Grenze (Polster verbraucht), gilt sie sofort, auch gegen die Daempfung.
  punkte = klemme(punkte, QUOTE_MIN, grenze);
  // Der Boost ist eine Zusage des guten Jahres, kein Anspruch: faellt das Team aus der Gesundheit (oder hat keine Angriffslust), verfaellt der Teil ueber 110 % sofort; darunter gilt die Daempfung.
  if (boostPunkte <= 0) punkte = Math.min(punkte, Math.max(QUOTE_OHNE_BOOST, QUOTE_MIN));
  return { punkte: r1(punkte), ziel: r1(ziel), boostMax: r1(boostMax), zeilen };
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
    betriebsergebnisC = kasse - vorjahr.kasse + kaeufe - verkaeufe;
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
