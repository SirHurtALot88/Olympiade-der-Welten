/**
 * DRAFT-ALTER (Stempel `kiDraftAlter`, 28.12., `docs/regeln/ki-draft-alter.md`): wie viele gute Jahre bringt ein Kandidat noch mit?
 *
 * Reine Rechnung aus dem SICHTBAREN Alter und dem Potenzial, wie der Klub es sieht; der verdeckte Lebenslauf (Abbaustart, Karriereende) wird nie
 * gelesen. Weich: kein Altersverbot, keine Quote. Wie stark ein Klub darauf achtet, folgt seinem Charakter (`draftAlterGewicht`).
 */

/** Zu- oder Abschlag auf den Stärke-Nutzen je Alter (Anteil, Gewicht 1). Zwischen den Stützstellen linear, außerhalb flach. */
const ALTERS_KURVE: ReadonlyArray<readonly [number, number]> = [
  [22, 0.06],
  [26, 0.04],
  [28, 0.015],
  [29, 0],
  [31, -0.04],
  [33, -0.1],
  [35, -0.14],
];

/** Nutzen-Punkte je Punkt Potenzial über der heutigen Güte, voll bis 21, aus ab 27. */
const TALENT_JE_PUNKT = 0.07;
const TALENT_VOLL_BIS = 21;
const TALENT_AUS_AB = 27;

const GEWICHT_MIN = 0.35;
const GEWICHT_MAX = 1.6;

export function alterAnteil(alter: number): number {
  const erste = ALTERS_KURVE[0]!;
  if (alter <= erste[0]) return erste[1];
  for (let i = 1; i < ALTERS_KURVE.length; i += 1) {
    const [bis, wert] = ALTERS_KURVE[i]!;
    const [von, davor] = ALTERS_KURVE[i - 1]!;
    if (alter <= bis) return davor + ((wert - davor) * (alter - von)) / (bis - von);
  }
  return ALTERS_KURVE[ALTERS_KURVE.length - 1]![1];
}

export type DraftAlterCharakter = {
  ambition?: number | null;
  starPriority?: number | null;
  sellForProfitAggression?: number | null;
  longContractPreference?: number | null;
};

/**
 * Wie sehr ein Klub auf das Alter schaut (1 = normal). Wer jetzt gewinnen will (Ehrgeiz, Star-Jäger), schaut weniger darauf und darf sich
 * einen alten Star holen; wer weiterverkauft oder lang bindet, schaut mehr darauf. Werte 0 bis 10, fehlend = neutral (5).
 */
export function draftAlterGewicht(charakter: DraftAlterCharakter): number {
  const n = (wert: number | null | undefined) => (Number.isFinite(wert) ? Number(wert) : 5) - 5;
  const gewicht =
    1 + 0.08 * n(charakter.sellForProfitAggression) + 0.06 * n(charakter.longContractPreference) - 0.08 * n(charakter.starPriority) - 0.05 * n(charakter.ambition);
  return Math.min(GEWICHT_MAX, Math.max(GEWICHT_MIN, gewicht));
}

/** Zusatz für die Sicht eines Kandidaten: Faktor auf den Stärke-Nutzen und Talent-Punkte. */
export function draftAlterWerte(alter: number, potenzial: number | null | undefined, guete: number, gewicht: number): { alterFaktor: number; talentBonus: number } {
  const jugend = Math.min(1, Math.max(0, (TALENT_AUS_AB - alter) / (TALENT_AUS_AB - TALENT_VOLL_BIS)));
  const luft = Math.max(0, (potenzial ?? 0) - guete);
  return { alterFaktor: 1 + gewicht * alterAnteil(alter), talentBonus: gewicht * jugend * luft * TALENT_JE_PUNKT };
}
