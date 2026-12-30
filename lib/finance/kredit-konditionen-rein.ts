/**
 * BANKKONDITIONEN, rein (ohne Spielstand): Zins, Annuitaet, Kreditlimit. Unsere Teams (`loan-service.ts`, das alles weiter exportiert) und die
 * Auslandsklubs (`lib/schatten`) rechnen dieselben Zahlen. Siehe docs/design/kredit-system.md.
 */

import { ZINSEN, ZINSEN_GELDPLAN } from "@/lib/finance/zinsen";

/** Finanzwert, bei dem die Bank genau den Leitzins nimmt. */
const FINANZWERT_MITTE = 5.5;
export const MIN_INTEREST_RATE = 0.07;
export const MAX_INTEREST_RATE = 0.2;
export const BASE_INTEREST_RATE = 0.1;
export const RISK_PER_MISSING_FINANCE_POINT = 0.012;
export const TERM_DISCOUNT_PER_SEASON = 0.004;
export const CAPACITY_CASH_SHARE = 0.15;
export const CAPACITY_MARKET_VALUE_SHARE = 0.3;
export const MIN_TERM_SEASONS = 1;
export const MAX_TERM_SEASONS = 10;

export function roundCash(value: number) {
  return Number(value.toFixed(1));
}

export function roundRate(value: number) {
  return Number(value.toFixed(4));
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * SAISON_KREDIT (22.12., Stempel `saisonKredit`): Geld fuer die Zahlungsfaehigkeit gibt es auch ueber den normalen Kreditrahmen hinaus, dann aber teurer.
 * `@stellschraube`
 */
export const SAISON_KREDIT_AUFSCHLAG = 0.03;

/** Zins ueber dem Rahmen: Bankzins plus Aufschlag, nie ueber dem Hoechstzins. */
export function zinsUeberRahmen(bankZins: number, leitzins?: number | null, halbiert = false): number {
  const hoechstens = leitzins == null ? MAX_INTEREST_RATE : halbiert ? ZINSEN_GELDPLAN.bankMax : ZINSEN.leitzinsMax;
  return roundRate(Math.min(hoechstens, bankZins + SAISON_KREDIT_AUFSCHLAG));
}

/** Kredite nur in ganzen C (1 C = 1 Mio; Chris 22.12.): aufgerundet. */
export function ganzeMillionen(betrag: number): number {
  return betrag > 0 ? Math.ceil(betrag - 1e-6) : 0;
}

/** Luft ueber dem vorausgesagten Fehlbetrag: dieser Anteil, mindestens `SAISON_KREDIT_LUFT_MIN` C. `@stellschraube` */
export const SAISON_KREDIT_LUFT_ANTEIL = 0.1;
export const SAISON_KREDIT_LUFT_MIN = 1;
/** Hat die Saison schon einen Saison-Kredit, gibt es einen zweiten erst, wenn die Prognose um mehr als so viele C ins Minus zeigt. `@stellschraube` */
export const SAISON_KREDIT_DEUTLICH = 2;

/** Ein Kredit, der den Fehlbetrag bis Saisonende mit etwas Luft deckt, in ganzen C (Fehlbetrag 15 -> 17). Ohne Fehlbetrag 0. */
export function saisonKreditBetragFuer(fehlbetrag: number): number {
  if (!(fehlbetrag > 0.049)) return 0;
  return ganzeMillionen(fehlbetrag + Math.max(SAISON_KREDIT_LUFT_MIN, fehlbetrag * SAISON_KREDIT_LUFT_ANTEIL));
}

/** Laufzeit (Saisons) des Notkredits im Zahlungsunfähigkeits-Ausgleich des KAUFFENSTERS. */
export const INSOLVENCY_BACKSTOP_TERM_SEASONS = 4;

export type LoanTerms = {
  interestRatePerSeason: number;
  installmentPerSeason: number;
};

/**
 * Annuität A = P * r / (1 - (1 + r)^(-n)) für eine beliebige (z. B. Team-)Rate, siehe
 * docs/design/kredit-system.md ("Zins- & Tilgungsmodell"). Bei r === 0 wird linear getilgt.
 * Geteilt zwischen `computeLoanTerms` (Bank-Satz) und Team-Angeboten (Phase 3), die einen
 * eigenen, unterbotenen Satz mitbringen statt ihn selbst herzuleiten.
 */
export function annuityInstallment(principal: number, ratePerSeason: number, termSeasons: number): number {
  const term = clamp(Math.round(termSeasons), MIN_TERM_SEASONS, MAX_TERM_SEASONS);
  const safePrincipal = Math.max(0, principal);
  if (safePrincipal === 0) return 0;
  const installment =
    ratePerSeason === 0 ? safePrincipal / term : (safePrincipal * ratePerSeason) / (1 - Math.pow(1 + ratePerSeason, -term));
  return roundCash(installment);
}

/**
 * Zins- & Annuitätenberechnung, siehe docs/design/kredit-system.md.
 * rate = clamp(0.10 + (10 - finances) * 0.012 - (termSeasons - 1) * 0.004, 0.07, 0.20)
 * A = P * r / (1 - (1 + r)^(-n))
 *
 * Mit `leitzins` (Stempel `zinsen`): derselbe Unterschied nach Finanzwert und Laufzeit, aber um den Leitzins herum (Finanzwert 5,5 = Leitzins), 10 bis 30 %.
 */
export function computeLoanTerms(input: { principal: number; termSeasons: number; finances: number; leitzins?: number | null; halbiert?: boolean }): LoanTerms {
  const termSeasons = clamp(Math.round(input.termSeasons), MIN_TERM_SEASONS, MAX_TERM_SEASONS);
  const finances = clamp(input.finances, 0, 10);
  const risk = (10 - finances) * RISK_PER_MISSING_FINANCE_POINT;
  const termDiscount = (termSeasons - 1) * TERM_DISCOUNT_PER_SEASON;
  const rate =
    input.leitzins == null
      ? roundRate(clamp(BASE_INTEREST_RATE + risk - termDiscount, MIN_INTEREST_RATE, MAX_INTEREST_RATE))
      : roundRate(
          clamp(
            input.leitzins + (FINANZWERT_MITTE - finances) * RISK_PER_MISSING_FINANCE_POINT - termDiscount,
            input.halbiert ? ZINSEN_GELDPLAN.bankMin : ZINSEN.leitzinsMin,
            input.halbiert ? ZINSEN_GELDPLAN.bankMax : ZINSEN.leitzinsMax,
          ),
        );
  const principal = Math.max(0, input.principal);

  return {
    interestRatePerSeason: rate,
    installmentPerSeason: annuityInstallment(principal, rate, termSeasons),
  };
}

/**
 * Kreditlimit: 0.15 * cash + 0.30 * marketValueTotal - aktuelleRestschuld, floor 0. Siehe
 * docs/design/kredit-system.md ("Kreditlimit"). Die Kappe basiert allein auf dem Teamwert
 * (Cash + Marktwert), damit Teams ohne Sponsor-Payout (z. B. Season 1) trotzdem eine
 * realistische Kapazität sehen statt 0 — kein separates Tragbarkeits-Limit über Jahreseinnahmen
 * mehr, das die Kappe sonst auf 0 kollabieren ließe.
 */
export function computeBorrowingCapacity(input: {
  cash: number;
  marketValueTotal: number;
  annualRevenue: number;
  currentOutstandingDebt: number;
}): number {
  const teamwertCap =
    CAPACITY_CASH_SHARE * Math.max(0, input.cash) + CAPACITY_MARKET_VALUE_SHARE * Math.max(0, input.marketValueTotal);
  return roundCash(Math.max(0, teamwertCap - Math.max(0, input.currentOutstandingDebt)));
}

/**
 * SAISON_KREDIT: eine Aufstockung geht nur, solange die Jahresraten ALLER Kredite danach hoechstens diesen Anteil der festen Planeinnahmen belegen
 * (doppelt so viel wie beim freiwilligen Kredit), sonst waechst der Kredit unbegrenzt. Das Auffuellen auf den Mindestkader ist ausgenommen. `@stellschraube`
 */
export const SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE = 0.4;
