/**
 * KLEINE VORLIEBE FUER BEKANNTE IM STARTDRAFT (23.12., Stempel `kiScoutZiel`): bei gleichem Eindruck nimmt ein KI-Team eher den, den es gescoutet hat.
 * Ein vorsichtiger Manager mehr, ein risikofreudiger weniger (`bias.riskTolerance`, 1 bis 10). Ein Zuschlag auf den Kaufwert, kein Ausschluss:
 * Unbekannte bleiben waehlbar, Fehlgriffe kommen weiter vor.
 */

/** STELLSCHRAUBE: Zuschlag bei voll gescoutetem Spieler und mittlerem Manager; ein Punkt Team-Geschichte ist 12 wert (Probedrafts 23.12.: 12 reichte nicht). @stellschraube */
export const KI_BEKANNT_NUTZEN = 70;

/** Wie viel vom Zuschlag es bei welchem Wissen gibt: leicht (25 %) 0,6, halb 0,8, ganz 1; darunter anteilig. */
export function kiBekanntAnteil(prozent: number): number {
  if (!(prozent > 0)) return 0;
  if (prozent >= 100) return 1;
  if (prozent >= 50) return 0.8;
  return (Math.min(prozent, 25) / 25) * 0.6;
}

export function kiBekanntNutzen(prozent: number, riskTolerance: number | null | undefined, nutzen: number = KI_BEKANNT_NUTZEN): number {
  const risiko = typeof riskTolerance === "number" && Number.isFinite(riskTolerance) ? riskTolerance : 5;
  const vorsicht = Math.min(1.4, Math.max(0.5, 1.5 - risiko / 10));
  return Math.round(nutzen * vorsicht * kiBekanntAnteil(prozent) * 100) / 100;
}
