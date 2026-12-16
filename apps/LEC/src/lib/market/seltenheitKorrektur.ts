/**
 * Von Chris bestaetigte Korrekturen falscher Seltenheits- oder Code-Angaben im Titel (16.12.2026), je Artikel-ID.
 * Der Marktabgleich rechnet mit dieser Angabe statt mit dem Titel; Titel und Billbee bleiben unveraendert
 * (dort muss Chris den Tag selbst berichtigen, dann faellt der Eintrag hier weg).
 * Quelle je Eintrag: Chris' Angabe bzw. Kartenfoto und Cardmarket-Ansicht.
 */
export const SELTENHEIT_KORREKTUR: Record<string, { seltenheit: string; code?: string; grund: string }> = {
  // ALIN-DE078: Cardmarket kennt nur Secret Rare (V.1) und Quarter Century Secret Rare (V.2)
  cmv86twyh06kdk21uyb8kyfr2: { seltenheit: "Secret Rare", grund: "Titel sagt Ultra Rare; Chris: gibt es als Secret" },
  // INFO-DE058: Cardmarket V.1 = Ultra Rare
  cmv86tx8x06mck21ubfmkj9b9: { seltenheit: "Ultra Rare", grund: "Titel sagt Super Rare; Chris: Ultra Rare V.1" },
  // LCKC-DE001 ohne Angabe im Titel
  cms2tu4yu00qr7dqa5xk9ofmh: { seltenheit: "Ultra Rare", grund: "Titel ohne Seltenheit; Chris: Ultra Rare" },
  // TOCH-DE029 ohne Angabe im Titel
  cms2ttwlv002v7dqade31pm2e: { seltenheit: "Rare", grund: "Titel ohne Seltenheit; Chris: Rare" },
  // MZTM-DE026: Foto zeigt eine Ultra Rare
  cms2tvz5e09wn7dqa65qgj26h: { seltenheit: "Ultra Rare", grund: "Titel sagt Secret Rare; Kartenfoto: Ultra Rare" },
  // Foto zeigt BLTR-DE054, Secret Rare (Titel nennt RA03-DE197)
  cmv86tw6606fkk21uva2ai3gb: { seltenheit: "Secret Rare", code: "BLTR-DE054", grund: "Titel sagt RA03-DE197; Kartenfoto: BLTR-DE054" },
};
