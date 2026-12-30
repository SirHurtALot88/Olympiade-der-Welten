/**
 * Von Chris bestaetigte Korrekturen falscher Seltenheits- oder Code-Angaben im Titel (16.12.2026), je Artikel-ID.
 * Der Marktabgleich rechnet mit dieser Angabe statt mit dem Titel; Titel und Billbee bleiben unveraendert
 * (dort muss Chris den Tag selbst berichtigen, dann faellt der Eintrag hier weg).
 * Quelle je Eintrag: Chris' Angabe bzw. Kartenfoto und Cardmarket-Ansicht.
 */
export const SELTENHEIT_KORREKTUR: Record<string, { seltenheit: string; code?: string; produkt?: number; grund: string }> = {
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
  // Lieder der Beherrscher: Titel sagt RA05-DE039 (das ist Schlangenauge Verdammter Drache); Foto und Ordner „Ultimate“: RA05-DE081 (Ultimate = Prismatic Ultimate Rare)
  cmv86twhz06hmk21ujsk5vc6z: { seltenheit: "Ultimate Rare", code: "RA05-DE081", grund: "Titel sagt RA05-DE039; Kartenfoto und Ordner Ultimate: RA05-DE081" },
  // MAMS-DE002 UR v2 = Ultra Rare V2 Full Art (Chris 30.12.): Cardmarket führt 4 Produkte (V1 Ultra Rare 921434, V2 921435, V3 Starlight, V4 Grand Master), V2 ist das zweite nach idProduct
  cmxoqa5yf0f67pe1uv2tu8x92: { seltenheit: "Ultra Rare", produkt: 921435, grund: "MAMS-DE002 v2: Chris: Ultra Rare V2 Full Art (Cardmarket V.2)" },
  // RA04-DE029: Chris: Gold gibt es dort nicht, also Platinum Secret Rare
  cms2tucpm01bz7dqaosxwr1jz: { seltenheit: "Platinum Secret Rare", grund: "Titel sagt Gold Secret Rare; Chris: Platinum Secret Rare" },
  // Aeltere Ausgabe (Chris, 16.12.): feste Cardmarket-Produkte, weil der Katalog zwei Expansionen nennt
  cms2tu11700fi7dqaa0q0c4ed: { seltenheit: "Common", produkt: 475899, grund: "SDSA-DE029: Chris: die aeltere Ausgabe (Expansion 3133)" },
  cmweysa3t1mp8qa22viwanrww: { seltenheit: "Super Rare", produkt: 104374, grund: "DP2-DE024: Chris: die aeltere Ausgabe (Expansion 1067)" },
  // LON-034 und LON-025: Foto zeigt (c) 1996, also die Originalausgabe (aeltestes Produkt der Expansion), nicht die 25th-Neuauflagen
  cmv86txxy06qqk21uc71e26j6: { seltenheit: "Super Rare", produkt: 103388, grund: "LON-034: Foto 1996, Originalausgabe" },
  cmv86txz506qyk21us7hktzyx: { seltenheit: "Ultra Rare", produkt: 106106, grund: "LON-025: Foto 1996, Originalausgabe" },
};
