/**
 * LAUFZEIT ALS TENDENZ (Chris 20.12., Doku `docs/regeln/laufzeit-tendenz.md`, Stempel `laufzeitTendenz`).
 *
 * Chris: „… dass es keinen Hardcut mehr gibt wie früher, sondern der Spieler hat eine gewisse Tendenz. Du kannst das in Anführungszeichen
 * überschreiben: wenn du ihm mehr bietest oder ein cooles Team hast, ist er auch bereit, einen anderen Vertrag einzugehen.“
 *
 * Bisher (Laufzeit-Forderung 28.11., `laufzeit-forderung.ts`): zwei oder mehr Saisons unter der Mindestlaufzeit = Ablehnung, kein Geld rettet das.
 * Mit der Tendenz:
 *   - Es gibt KEINE harte Ablehnung durch die Laufzeit mehr. Jede Saison unter der Mindestlaufzeit kostet denselben Aufschlag
 *     (15 bis 25 %, wie bisher fuer eine Saison), die Saisons zaehlen zusammen: 2 Saisons darunter +30 bis +50 %, 3 Saisons +45 bis +75 %.
 *     Wer mehr bietet (das Gehalt ueber der Forderung), ueberstimmt die Tendenz also mit Geld.
 *   - ANZIEHUNG (−1 .. +1) aus Team-Fit (60 %) und Teamruf (40 %): ein cooles Team macht ihn nachgiebiger, ein schlechtes Umfeld stur.
 *       Aufschlag-Faktor = 1 − 0,5 × Anziehung (0,5 .. 1,5) auf beide Aufschlaege (zu kurz und zu lang).
 *       Ab +0,5: Mindestlaufzeit eine Saison tiefer („bei so einem Team unterschreibe ich auch kuerzer“).
 *       Ab −0,5: Wunsch- und Hoechstlaufzeit eine Saison tiefer („an so ein Umfeld binde ich mich nicht lang“).
 *   - Front- und Backloaded sind unberuehrt (die Form steht im Vertrag, nicht im Fenster).
 *
 * REIN: Fit und Ruf bekommt die Funktion von aussen (`laufzeit-forderung-spielstand.ts` liest sie am Spielstand). Fehlt einer, zaehlt er neutral.
 */

export const LAUFZEIT_TENDENZ = {
  /** Fit, bei dem er weder nachgiebiger noch sturer ist (etwa die Mitte der Liga: P50 am Abbild 5), und Fit-Abstand fuer ±1 (20 = +1, −10 = −1). */
  FIT_NEUTRAL: 5,
  FIT_SPANNE: 15,
  /** Teamruf (0..100, Sponsor-Ruf `rufFuer`), bei dem er neutral ist, und Abstand fuer ±1 (80 = +1, 20 = −1). */
  RUF_NEUTRAL: 50,
  RUF_SPANNE: 30,
  GEWICHT_FIT: 0.6,
  GEWICHT_RUF: 0.4,
  /** Ab diesem Betrag der Anziehung wird das Fenster um eine Saison verschoben. */
  SCHWELLE_VERSCHIEBUNG: 0.5,
  /** Aufschlag-Faktor = 1 − HEBEL × Anziehung. */
  AUFSCHLAG_HEBEL: 0.5,
} as const;

/** Was die Tendenz am Fenster geaendert hat (steht im Fenster, damit Anzeige und Buchung dieselbe Zahl lesen). */
export type LaufzeitTendenzInfo = {
  /** −1 (stures Umfeld) .. +1 (cooles Team). */
  anziehung: number;
  /** Faktor auf die Aufschlaege, 0,5 .. 1,5. */
  aufschlagFaktor: number;
  /** Mindestlaufzeit um so viele Saisons gesenkt (0 oder 1). */
  mindestMinus: number;
  /** Wunsch- und Hoechstlaufzeit um so viele Saisons gesenkt (0 oder 1). */
  wunschMinus: number;
};

function begrenze(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

function zahlOderNull(x: number | null | undefined): number | null {
  return typeof x === "number" && Number.isFinite(x) ? x : null;
}

/** Anziehung des Teams fuer diesen Spieler. Fehlende Werte zaehlen neutral (0). */
export function laufzeitAnziehung(input: { fit?: number | null; ruf?: number | null }): number {
  const g = LAUFZEIT_TENDENZ;
  const fit = zahlOderNull(input.fit);
  const ruf = zahlOderNull(input.ruf);
  const fitN = fit == null ? 0 : begrenze((fit - g.FIT_NEUTRAL) / g.FIT_SPANNE, -1, 1);
  const rufN = ruf == null ? 0 : begrenze((ruf - g.RUF_NEUTRAL) / g.RUF_SPANNE, -1, 1);
  return Math.round(begrenze(g.GEWICHT_FIT * fitN + g.GEWICHT_RUF * rufN, -1, 1) * 1000) / 1000;
}

/** Die Tendenz zu einer Anziehung. */
export function laufzeitTendenzInfo(anziehung: number): LaufzeitTendenzInfo {
  const g = LAUFZEIT_TENDENZ;
  const a = begrenze(zahlOderNull(anziehung) ?? 0, -1, 1);
  return {
    anziehung: a,
    aufschlagFaktor: Math.round((1 - g.AUFSCHLAG_HEBEL * a) * 1000) / 1000,
    mindestMinus: a >= g.SCHWELLE_VERSCHIEBUNG ? 1 : 0,
    wunschMinus: a <= -g.SCHWELLE_VERSCHIEBUNG ? 1 : 0,
  };
}

/** Kurzer Grund fuer die Anzeige, `null` bei neutraler Lage. */
export function laufzeitTendenzGrund(t: LaufzeitTendenzInfo | null | undefined): string | null {
  if (!t) return null;
  if (t.mindestMinus > 0) return "Ein Team nach seinem Geschmack: Er unterschreibt auch kürzer.";
  if (t.wunschMinus > 0) return "Passt wenig zum Team: Er will sich nicht lange binden.";
  if (t.anziehung >= 0.15) return "Guter Fit und Ruf: Abweichungen kosten weniger.";
  if (t.anziehung <= -0.15) return "Schwacher Fit oder Ruf: Abweichungen kosten mehr.";
  return null;
}
