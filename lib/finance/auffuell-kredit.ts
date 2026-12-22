/**
 * KADER_SICHERUNG (22.12., Stempel `kaderSicherung`): wie viel zum Auffuellen geliehen wird (rein). EINE Rechnung fuer unsere KI-Teams
 * (`lib/ai/ai-notkader-service.ts`) und die Auslandsklubs (`lib/schatten/schatten-kader-sicherung.ts`).
 *
 * Das Auffuellen selbst, und wenn die Saison-Rechnung danach ins Minus laeuft (Gehaelter, Unterhalt und Kreditraten ueber den festen
 * Einnahmen), auch dieser Fehlbetrag fuer die restliche Saison. 0, wenn die Kasse reicht. Ohne Einnahmen-Planung zaehlt nur das Auffuellen.
 */
export function auffuellKreditBetrag(input: {
  kasse: number;
  auffuellKosten: number;
  gehaltSumme: number;
  unterhalt: number;
  kreditRaten: number;
  festeEinnahmen: number;
  restAnteil: number;
}): number {
  const laufendeLuecke =
    input.festeEinnahmen > 0
      ? Math.max(0, input.gehaltSumme + input.unterhalt + input.kreditRaten - input.festeEinnahmen) * Math.min(1, Math.max(0, input.restAnteil))
      : 0;
  const bedarf = input.auffuellKosten + laufendeLuecke - input.kasse;
  return bedarf > 0 ? Math.ceil(bedarf * 10) / 10 : 0;
}
