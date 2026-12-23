/**
 * BUDGET-AUFSCHLUESSELUNG (22.12., Rundgang 4, Fund N15): die Zahlen der Zeilen unter „Zwei Budgets des Vorstands“, so dass sie sich nachrechnen lassen.
 * Reine Anzeige: hier wird nichts entschieden. Jeder Wert steht im Stand (`berechneVorstandBudgetStand`) oder ist die dort verwendete Formel; die
 * Endwerte kommen unveraendert aus dem Stand.
 */
import { ALLES_PUFFER_ANTEIL, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";

const SPUERBAR = 0.05;
const spuerbar = (x: number) => (Math.abs(x) > SPUERBAR ? x : 0);

export type TransferAufschluesselung = {
  /** Vom Polster fuer das Mehrgehalt zurueckgelegt (Gehaltsquote ueber 100 %). */
  gehaltsReserve: number;
  /** Aufschlag, weil die Abzuege die Kasse uebersteigen und „verfuegbar“ nicht unter null geht. */
  nullBoden: number;
  /** „x Freigabe“: verfuegbar plus angezapfte Ruecklage mal Freigabe, ggf. begrenzt. */
  freigabeWert: number;
  /** Die Freigabe ueber 100 % endet am Kassen-Boden. */
  freigabeBegrenzt: boolean;
};

export function transferAufschluesselung(s: VorstandBudgetStand): TransferAufschluesselung {
  const h = s.herleitung;
  const reserve = s.gehalt.gehaltReserve ?? 0;
  const roh = h.anfangskasse - h.ruecklageZiel - h.gehaltspuffer - reserve;
  const basis = h.verfuegbar + h.angezapft;
  const q = s.anteil;
  const ungebremst = q * basis;
  const freigabeWert = q > 1 ? Math.min(ungebremst, Math.max(basis, Math.max(0, h.anfangskasse) * (1 - ALLES_PUFFER_ANTEIL))) : ungebremst;
  return {
    gehaltsReserve: spuerbar(reserve),
    nullBoden: spuerbar(Math.max(0, h.verfuegbar - roh)),
    freigabeWert,
    freigabeBegrenzt: ungebremst - freigabeWert > SPUERBAR,
  };
}

export type GehaltAufschluesselung = {
  /** Ueber 100 % rechnet die Freigabe auf die festen Einnahmen, nicht auf das tragbare Gehalt. */
  aufFesteEinnahmen: boolean;
  /** …und nie unter das tragbare Gehalt: dann gilt dieses. */
  mindestensTragbar: boolean;
  /** Was zwischen den Zeilen darueber und dem Budget liegt: negativ = Obergrenze, positiv = laufende Vertraege. */
  rest: number;
};

/** `budget` = Gehaltsbudget ohne Kaderplatz-Zuschlag, wie die Seite es zeigt (`gehaltsgeldAusStand`). */
export function gehaltAufschluesselung(s: VorstandBudgetStand, budget: number): GehaltAufschluesselung {
  const h = s.herleitung;
  const aufFesteEinnahmen = s.gehalt.quote > 1 && h.festeEinnahmen != null;
  const summe = h.gehaltsbudgetVorUmschichten + s.umschichten.aktuell + h.gehaltSonder + (s.hebel?.gehaltAufschlag ?? 0) + (s.gehalt.ausKasse?.zuschlag ?? 0);
  return {
    aufFesteEinnahmen,
    mindestensTragbar: aufFesteEinnahmen && h.tragbaresGehalt > s.gehalt.quote * (h.festeEinnahmen ?? 0) + SPUERBAR,
    rest: spuerbar(budget - summe),
  };
}
