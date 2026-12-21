/** SICHT-WAECHTER, echte Rennen: Zeitfahren Hoellenschlund (Aufteilung 21.12., s. tests/helpers/sicht-waechter-rennen.ts). Selbsttest und Sonde: tests/arena-sicht-waechter.test.ts. */

import { ZF, echteRennen, type Disziplin } from "./helpers/sicht-waechter-rennen";

// Seit der Naehe-Regel (Kontakt nur bei hoechstens 1,4 m, 13.12.) sind Koerperkontakte selten (rund einer je vier Spiele): feste Saaten, in denen die Spielregel Kontakt hat
// (gefunden mit der Spur, scripts/pruefe-sicht-waechter.ts), damit Kamera und Naehe etwas zu pruefen haben.
const SAATEN = [1337, 6, 10, 16, 17, 18, 25, 45, 58, 60];
const SAATEN_QA = [1337, 1];

const zfSpuren = (kontakt: string, saaten: number[]) => () => saaten.map((saat) => {
  const k = `${kontakt}|${saat}`;
  if (!ZF.spuren.has(k)) ZF.spuren.set(k, ZF.seite!.spur({ saat, kontakt }));
  return ZF.spuren.get(k)!;
});
/** Eine Disziplin = ein Eintrag. Weitere Disziplinen tragen sich ein, sobald ihr Motor die Spur schreibt. */
const DISZIPLINEN: Disziplin[] = [];
DISZIPLINEN.push({
  id: "time-trial", titel: "Zeitfahren Hoellenschlund",
  laeufe: [
    { id: "neu", titel: "Spielregel (bahnKontakt neu), 8 Saaten", spuren: zfSpuren("neu", SAATEN), pruefungen: ["naehe", "blick", "kamera", "weg", "karte"], mindestEreignisse: 8 },
    { id: "qa", titel: "Aufnahme-Hebel (bahnKontakt qa), 2 Saaten", spuren: zfSpuren("qa", SAATEN_QA), pruefungen: ["naehe"] },
  ],
});

echteRennen("Zeitfahren Hoellenschlund", DISZIPLINEN);
