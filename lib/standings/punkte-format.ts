/**
 * PUNKTE MIT KOMMASTELLEN UND MEHR-TEAM-WERTUNG (Baustein B12, Bauplan `docs/design/bauplan-disziplinen-15-12.md`).
 *
 * Kleines REINES Modul, noch an keiner Stelle verdrahtet (kein Stempel, keine Wertung, kein Speicherformat). Es liefert die
 * Bausteine, die die Grosse Staffel (16 Teams, `docs/design/staffel-varianten-15-12.md`, Abschnitt "Wertung") und jede Stelle
 * mit halben Punkten brauchen:
 *
 *  - `formatPunkte` / `parsePunkte`: Komma als Dezimaltrenner, ganze Zahlen ohne ",0", halbe als "4,5".
 *  - `addierePunkte` / `summierePunkte` / `vergleichePunkte`: rechnen und sortieren auf dem 0,5-Raster ueber GANZZAHLIGE
 *    HALBPUNKTE (4,5 = 9), damit nie Fliesskomma-Rauschen (0,1 + 0,2) in eine Tabelle oder einen Vergleich kommt.
 *  - `leiterPunkte(platz, teams)`: Tabellenpunkte der Staffel-Leiter (Chris, 15.12.).
 *  - `bilanzNachVierteln(platz, teams)`: Eintrag der Bilanzspalte 3P-2P-U-N nach Vierteln (Chris, 15.12.).
 *
 * WICHTIG: Die Raster-Rechnung (`addierePunkte`, `vergleichePunkte`) ist fuer Punkte im 0,5-Schritt gedacht. Bestehende Tabellen
 * tragen daneben Werte mit einer Nachkommastelle (Mutator-Aufschlag, Punkteverhaeltnis); fuer sie bleibt die bestehende
 * Rechnung (`Math.round(x * 10) / 10`) zustaendig, bis eine Fundstelle bewusst umgebaut wird (siehe Befund B12 im Bauplan).
 */

/** Punkte je Platz der Staffel-Leiter bei 16 Teams (Plaetze 1 bis 16). Chris, 15.12.: 4,5 / 4 / 3,5 / 3,5 / 3 / 3 ... 0,5 / 0,5. */
export const STAFFEL_LEITER_16: readonly number[] = [
  4.5, // Platz 1 (Sieger: ein halber Punkt Extra)
  4, // Platz 2
  3.5, 3.5, // Platz 3 bis 4
  3, 3, // 5 bis 6
  2.5, 2.5, // 7 bis 8
  2, 2, // 9 bis 10
  1.5, 1.5, // 11 bis 12
  1, 1, // 13 bis 14
  0.5, 0.5, // 15 bis 16
];

/**
 * Punkte je Platz der Staffel-Leiter bei 20 Teams (Chris, 18.12.): 5 / 4,5 / 4 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 / 0 / 0.
 * Summe 45,5, Schnitt 2,28 wie bei 16 Teams (die Staffel wird mit mehr Teams nicht wichtiger).
 */
export const STAFFEL_LEITER_20: readonly number[] = [5, 4.5, 4, 4, 3.5, 3.5, 3, 3, 2.5, 2.5, 2, 2, 1.5, 1.5, 1, 1, 0.5, 0.5, 0, 0];

/** Teamzahl der urspruenglich entschiedenen Leiter (Staffel, 16er-Liga). */
export const STAFFEL_TEAMS = 16;

/** Ligagroessen, fuer die Leiter und Bilanz festgelegt sind (16: Chris 15.12.; 20: Chris 18.12.). Jede andere Groesse bleibt bei Vierergruppen. */
export const STAFFEL_GROSS_GROESSEN: readonly number[] = [16, 20];

/** Gibt es fuer eine Liga dieser Groesse eine festgelegte Staffel-Leiter (Rennen mit der ganzen Liga)? */
export function istStaffelGrossGroesse(teams: number): boolean {
  return STAFFEL_GROSS_GROESSEN.includes(teams);
}

const LEITER_JE_TEAMZAHL: Readonly<Record<number, readonly number[]>> = { 16: STAFFEL_LEITER_16, 20: STAFFEL_LEITER_20 };

/** Eintrag der Bilanzspalte 3P-2P-U-N. */
export type BilanzEintrag = "3P" | "2P" | "U" | "N";

function istEndlich(wert: unknown): wert is number {
  return typeof wert === "number" && Number.isFinite(wert);
}

/** Auf ganze Halbpunkte (Punkte x 2), kaufmaennisch symmetrisch (-0,25 -> -1 Halbpunkt wie +0,25 -> +1; nie -0). */
function zuHalbpunkten(punkte: number): number {
  const halb = Math.sign(punkte) * Math.round(Math.abs(punkte) * 2);
  return halb === 0 ? 0 : halb;
}

function vonHalbpunkten(halb: number): number {
  return halb / 2;
}

/** Liegt der Wert exakt auf dem 0,5-Raster (ganze oder halbe Punkte)? */
export function istHalbpunktRaster(punkte: number | null | undefined): boolean {
  return istEndlich(punkte) && Number.isInteger(punkte * 2);
}

/**
 * Anzeige: Komma als Dezimaltrenner, ganze Zahlen ohne ",0" ("4"), halbe als "4,5". Werte mit mehr als einer Nachkommastelle werden
 * wie in den bestehenden Tabellen auf EINE Stelle gerundet (42,2). `null`/`undefined`/nicht endlich: "–".
 */
export function formatPunkte(punkte: number | null | undefined): string {
  if (!istEndlich(punkte)) return "–";
  const gerundet = Math.round(punkte * 10) / 10;
  const text = String(gerundet === 0 ? 0 : gerundet);
  return text.replace(".", ",");
}

/**
 * Eingabe lesen: "4,5", "4.5", " 4 ", "-1,5", "−1,5" und deutsche Tausender ("1.234,5"). Gibt den Wert OHNE Rastern zurueck
 * (Parsen rundet nicht); `null` bei leerem oder ungueltigem Text.
 */
export function parsePunkte(text: string | null | undefined): number | null {
  if (typeof text !== "string") return null;
  const bereinigt = text.trim().replace(/\u2212/g, "-").replace(/\s+/g, "");
  if (bereinigt === "") return null;
  const normal = bereinigt.includes(",") ? bereinigt.replace(/\./g, "").replace(",", ".") : bereinigt;
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(normal)) return null;
  const wert = Number(normal);
  return Number.isFinite(wert) ? (wert === 0 ? 0 : wert) : null;
}

/** a + b, danach auf das 0,5-Raster gerundet (ganze Halbpunkte, ohne Fliesskomma-Rauschen: 0,1 + 0,2 = 0,5). */
export function addierePunkte(a: number, b: number): number {
  return vonHalbpunkten(zuHalbpunkten(a + b));
}

/** Summe einer Liste auf dem 0,5-Raster; `null`/nicht endliche Eintraege zaehlen 0. */
export function summierePunkte(liste: ReadonlyArray<number | null | undefined>): number {
  let halb = 0;
  // Punkte auf dem Raster sind als Halbpunkte exakte Ganzzahlen; Rauschen entsteht nie und wird je Summand abgefangen.
  for (const p of liste) if (istEndlich(p)) halb += Math.sign(p) * Math.round(Math.abs(p) * 2);
  return vonHalbpunkten(halb === 0 ? 0 : halb);
}

/**
 * Vergleich auf dem 0,5-Raster: negativ, 0, positiv wie `a - b`. `null` ist kleiner als jede Zahl, zwei `null` sind gleich.
 * Absteigend sortieren (Rang 1 = meiste Punkte): `vergleichePunkte(b.punkte, a.punkte)`.
 */
export function vergleichePunkte(a: number | null | undefined, b: number | null | undefined): number {
  const linksFehlt = !istEndlich(a);
  const rechtsFehlt = !istEndlich(b);
  if (linksFehlt || rechtsFehlt) return linksFehlt && rechtsFehlt ? 0 : linksFehlt ? -1 : 1;
  return zuHalbpunkten(a) - zuHalbpunkten(b);
}

/**
 * Tabellenpunkte der Staffel-Leiter: Platz 1 = 4,5, Platz 2 = 4, danach je zwei Plaetze eine halbe Stufe weniger bis 0,5
 * (16 Teams, Chris, 15.12.). Gleichplatzierte Teams bekommen den Wert ihres Platzes; die Tabelle der Plaetze 3 bis 16 ist
 * paarweise gleich (3-4 = 3,5 ... 15-16 = 0,5). `null` bei anderer Teamzahl als 16 oder Platz ausserhalb 1 bis 16: fuer
 * andere Feldgroessen gibt es keine festgelegte Leiter, sie wird nicht erfunden.
 */
export function leiterPunkte(platz: number, teams: number): number | null {
  const leiter = LEITER_JE_TEAMZAHL[teams];
  if (!leiter) return null;
  if (!Number.isInteger(platz) || platz < 1 || platz > teams) return null;
  return leiter[platz - 1] ?? null;
}

/**
 * Eintrag der Bilanzspalte (Name aus der ersten Fassung): 16 Teams nach Vierteln (Chris, 15.12.): Platz 1 bis 4 = 3P, 5 bis 8 = 2P, 9 bis 12 = U,
 * 13 bis 16 = N. 20 Teams (Chris, 18.12.): 1 bis 8 = 3P, 9 bis 12 = 2P, 13 bis 16 = U, 17 bis 20 = N.
 * `null` bei anderer Teamzahl als 16 oder 20 oder Platz ausserhalb 1 bis `teams`.
 */
export function bilanzNachVierteln(platz: number, teams: number): BilanzEintrag | null {
  if (!istStaffelGrossGroesse(teams)) return null;
  if (!Number.isInteger(platz) || platz < 1 || platz > teams) return null;
  if (teams === 20) {
    // Chris 18.12.: Platz 1-8 = 3P, 9-12 = 2P, 13-16 = U (Unentschieden), 17-20 = N.
    return platz <= 8 ? "3P" : platz <= 12 ? "2P" : platz <= 16 ? "U" : "N";
  }
  const viertel = Math.floor((platz - 1) / (teams / 4));
  return (["3P", "2P", "U", "N"] as const)[viertel] ?? null;
}

/** Spanne der Staffel-Leiter als Text („4,5 bis 0,5“, bei 20 Teams „5 bis 0“); `null` ohne festgelegte Leiter fuer diese Teamzahl. Fuer Legenden und Hinweise statt fester Zahlen. */
export function staffelLeiterSpanne(teams: number): string | null {
  const oben = leiterPunkte(1, teams);
  const unten = leiterPunkte(teams, teams);
  if (oben == null || unten == null) return null;
  return `${formatPunkte(oben)} bis ${formatPunkte(unten)}`;
}

/** Bilanz-Zuordnung der Staffel als Satz („Platz 1 bis 8 als 3P, 9 bis 12 als 2P, ...“), aus `bilanzNachVierteln`; `null` ohne festgelegte Leiter. */
export function staffelBilanzText(teams: number): string | null {
  if (!istStaffelGrossGroesse(teams)) return null;
  const teile: string[] = [];
  let von = 1;
  for (let platz = 1; platz <= teams; platz += 1) {
    const eintrag = bilanzNachVierteln(platz, teams);
    if (platz === teams || eintrag !== bilanzNachVierteln(platz + 1, teams)) {
      teile.push(`${von} bis ${platz} als ${eintrag}`);
      von = platz + 1;
    }
  }
  return `Platz ${teile.join(", ")}.`;
}
