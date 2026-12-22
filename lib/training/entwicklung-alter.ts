/**
 * ENTWICKLUNG NEU6: ALTER, TALENTSPRUNG, ALTERSABBAU (Konzept /mnt/project-files/alter/konzept.md Abschnitte 4 bis 6, Scheibe A2).
 *
 * Reine Zahlen und Rechenbausteine, ohne Spielstand-Zugriff (der Aufrufer reicht Lebenslauf und Werte herein). Gilt nur beim Stempel
 * `entwicklungsRegel = "neu6"` oder `"neu7"` (`lib/resolve/entwicklung-regel.ts`) UND vorhandenem Lebenslauf (`alterRegel`); sonst rechnet alles wie "neu5".
 *
 * NEU7 (20.12., Chris: Spitze und Liga-Schnitt sollen ueber 30 bis 40 Saisons stabil bleiben, neue Talente muessen die Plaetze der alten Stars uebernehmen):
 * nur die ENTFALTUNG aendert sich, Abbau, Deckel nach Alter, Lebenslauf und Wiedergeburt bleiben wie in "neu6". Der Wirtschafts-Benchmark (40 Saisons, 5 Saaten, Start
 * aus dem echten Abbild) zeigte bei "neu6": Spieler erreichten nur etwa 72 % ihres Potenzials, die Spitze fiel von 75 auf 50 (Top-100-Marktwert).
 * Ursache war nicht das Potenzial der Neulinge und nicht der Deckel, sondern das Entfaltungstempo: normale Typen schlossen nur 3 % der Luecke je Saison.
 * Aenderungen: (1) Typ-Abstaende kleiner (Wunderkind 0,35 statt 0,27 der Luecke je Saison, normal 0,11 statt 0,03, stockend 0,03 statt 0,004), (2) das Fenster bleibt
 * laenger offen (bis 23 Jahre voll, bis 26 0,9, bis 29 0,6 statt 1 / 0,8 / 0,45 / 0,18), (3) wer viel Potenzial hat, entfaltet sich schneller (Faktor 0,3 bei Potenzial
 * 61 und darunter, bis 1,3 bei 91 und darueber), damit die Spitze nachwaechst, ohne dass alle Spieler im Team zulegen (sonst reisst der Liga-Schnitt aus dem Korridor).
 * Dazu darf der Ligafaktor (Thermostat) bei "neu7" bis 2,0 statt 1,6 (`ligaFaktorMax`, `entwicklung-neu.ts`). Doku: `docs/design/entwicklung-neu7-20-12.md`.
 *
 * Zwei Zusaetze zur Entwicklung je Spieltag (beide in Netto-Punkten der Summe der zwoelf Attribute):
 *   ENTFALTUNG (Wachstum)  junge Spieler mit Luft zum Potenzial legen zu: Rate nach Entwicklungstyp x Alters-Fenster x Luft (Gesamtwert) x 7,1
 *                          Netto je Gesamtwert-Punkt x Eichfaktor K, gleichmaessig auf die Spieltage verteilt, je Attribut nach dessen Luft zur Obergrenze.
 *   ALTERSABBAU            ab dem Abbaustart des Spielers: Tempo (Anteil des Gesamtwerts je Saison, steigt je Abbaujahr) x Gesamtwert x 7,1, Koerper zuerst.
 * Dazu der Saison-Deckel nach Alter (40 / 30 / 20) und ein weiterer Boden (-35) fuer Spieler im Abbau.
 *
 * NEU8 (21.12., Chris: Talente sollen zu Stars werden, Alte Stats und Wert verlieren, Kopf baut mit ab; Bericht `/mnt/project-files/gehalt-analyse/talente-21-12.md`, Doku
 * `docs/design/entwicklung-neu8-21-12.md`): sechs Stellschrauben auf "neu7" (alle weich, kein harter Deckel; Zahlen in den `*_NEU8`-Konstanten unten, ein Regler je Zeile):
 * (1) Entfaltung x1,5, (2) Potenzial-Faktor unten 0,6 statt 0,3, (3) weiche Bremse spaeter (x1,5: 36 / 27 / 18), (4) Altersabbau x1,5 und steiler ab 33 (x1,5),
 * ueber 60 Netto je Saison zaehlt der Rest nur halb (weicher Boden statt hartem -35), (5) der Kopf baut mit ab (Intelligenz 0,35, Wille 0,3, Entschlossenheit 0,3,
 * der Koerper 1,2 bis 1,6, also etwa fuenfmal langsamer). Dazu gehoert der gemeinsame Weg fuer Ausland und Pool (`lib/schatten/welt-entwicklung-rechnung.ts`) und der
 * Wegfall des Liga-Thermostats (`ligaAbbauFaktor` = 1). Alles hinter `stufe === "neu8"`; "neu7" rechnet unveraendert.
 *
 * Eichung: `ENTFALTUNG_K` ist der einzige Regler (Rechenmodell `scripts/modell-entwicklung-neu6.ts`, Doku `docs/design/entwicklung-neu6-20-12.md`).
 */
import type { PlayerGeneratorAttributeName, PlayerLifecycleRecord } from "@/lib/data/olyDataTypes";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";

/** Ein Gesamtwert-Punkt entspricht etwa so vielen Netto-Punkten der zwoelf Attribute (Messung 23.11., Konzept Abschnitt 2). */
export const NETTO_JE_GESAMTWERT = 7.1;

/** Stufe der Alters-Entwicklung: "neu6" (20.12., Stempel `entwicklungsRegel`), "neu7" (spaeter am 20.12., Generationen halten die Spitze) und "neu8" (21.12., Talente und Altersabbau). */
export type AlterStufe = "neu6" | "neu7" | "neu8";

/** Eichfaktor der Entfaltung (Rechenmodell 20.12.: K 0,30 haelt den Schnitt der Teams bei etwa +0,5; Konzept nannte 0,45). */
export const ENTFALTUNG_K = 0.3;

/** Anteil der Restluecke (Gesamtwert) je Saison bei Alters-Fenster 1,0, vor K. Chris' Verteilung 3/7/20/40/20/10 %. */
export const ENTFALTUNG_RATE: Readonly<Record<PlayerLifecycleRecord["entwicklung"], number>> = {
  wunder: 0.9,
  blitz: 0.4,
  schnell: 0.2,
  normal: 0.1,
  langsam: 0.045,
  stockend: 0.012,
};

/**
 * "neu7": Anteil der Restluecke (Gesamtwert) je Saison bei Alters-Fenster 1,0 und Potenzial-Faktor 1,0, schon mit dem Eichfaktor verrechnet (kein zweites K).
 * Stufe "neu6" rechnet weiter `ENTFALTUNG_K x ENTFALTUNG_RATE`.
 */
export const ENTFALTUNG_RATE_NEU7: Readonly<Record<PlayerLifecycleRecord["entwicklung"], number>> = {
  wunder: 0.55,
  blitz: 0.22,
  schnell: 0.165,
  normal: 0.11,
  langsam: 0.066,
  stockend: 0.03,
};

/** "neu8": Entfaltung x1,5 gegenueber "neu7" (Stellschraube 1; gleicht auch aus, dass die Formel 7,1 statt 11,4 Attributpunkte je Staerkepunkt rechnet). */
export const ENTFALTUNG_MUL_NEU8 = 1.5;
export const ENTFALTUNG_RATE_NEU8: Readonly<Record<PlayerLifecycleRecord["entwicklung"], number>> = Object.fromEntries(
  Object.entries(ENTFALTUNG_RATE_NEU7).map(([k, v]) => [k, v * ENTFALTUNG_MUL_NEU8]),
) as Record<PlayerLifecycleRecord["entwicklung"], number>;

/** Ab "neu7" (also "neu7" und "neu8"): Fenster, Potenzial-Faktor und weiche Bremse statt hartem Deckel. */
export function istNeu7Plus(stufe: AlterStufe | null | undefined): boolean {
  return stufe === "neu7" || stufe === "neu8";
}

/** "neu7": Fenster-Stufen (bis 20, bis 23, bis 26, bis 29 Jahre) und Potenzial-Faktor (linear von `POTENZIAL_FAKTOR_VON` bis `..._BIS`, Gesamtwert-Skala). */
const FENSTER_NEU7: readonly number[] = [1, 1, 0.9, 0.6];
const FENSTER_NEU6: readonly number[] = [1, 0.8, 0.45, 0.18];
export const POTENZIAL_FAKTOR_NEU7 = { von: 61, bis: 91, faktorVon: 0.3, faktorBis: 1.3 } as const;
/** "neu8" (Stellschraube 2): untere Grenze 0,6 statt 0,3, auch Spieler mit mittlerem Potenzial wachsen spuerbar. */
export const POTENZIAL_FAKTOR_NEU8 = { von: 61, bis: 91, faktorVon: 0.6, faktorBis: 1.3 } as const;

/** Faktor auf die Entfaltung nach Potenzial (Gesamtwert-Skala): 0,3 ("neu8": 0,6) bei 61 und darunter, 1,3 bei 91 und darueber, dazwischen linear. Stufe "neu6": immer 1. */
export function potenzialFaktor(potenzial: number | null | undefined, stufe: AlterStufe = "neu6"): number {
  if (!istNeu7Plus(stufe) || potenzial == null || !Number.isFinite(potenzial)) return 1;
  const z = stufe === "neu8" ? POTENZIAL_FAKTOR_NEU8 : POTENZIAL_FAKTOR_NEU7;
  const t = Math.max(0, Math.min(1, (potenzial - z.von) / (z.bis - z.von)));
  return z.faktorVon + (z.faktorBis - z.faktorVon) * t;
}

/**
 * ENTFALTUNG UND EINSATZ (20.12., Stempel `entfaltungEinsatz`, `lib/resolve/entfaltung-einsatz.ts`): 60 % der Entfaltung sind fest, 40 % haengen an der Einsatzquote
 * der Saison (Spieltage mit Einsatz / trainierte Spieltage). Der Faktor ist auf das Liga-Mittel der Quote geeicht: wer so oft spielt wie der Schnitt, waechst wie bisher,
 * wer nie spielt mit 60/83 etwa 0,72, wer fast immer spielt mit etwa 1,2. Kein harter Deckel; ohne Daten (Saisonbeginn, ohne Team) ist die Quote das Liga-Mittel, der Faktor 1.
 * Mittel am Abbild 20.12. (32 Teams, Spieltag 9): 0,572; Rang 1 im Kader 0,78, Rang 6 0,59, Rang 12 0,46 (`scripts/entwicklung/misst-einsatzquote.ts`).
 */
export const EINSATZ_ANTEIL = 0.4;
export const EINSATZ_QUOTE_MITTEL = 0.57;
/** Gewicht des Vorwissens (Liga-Mittel) in Spieltagen: nach den ersten Spieltagen zaehlt noch kaum der Zufall. */
export const EINSATZ_VORWISSEN_TAGE = 4;

/** Einsatzquote der Saison bis jetzt, mit dem Liga-Mittel als Vorwissen (4 Spieltage Gewicht); immer in [0, 1]. */
export function einsatzQuote(einsaetze: number, tage: number): number {
  const t = Math.max(0, tage);
  const e = Math.min(Math.max(0, einsaetze), t);
  return (e + EINSATZ_VORWISSEN_TAGE * EINSATZ_QUOTE_MITTEL) / (t + EINSATZ_VORWISSEN_TAGE);
}

/** Faktor auf die Entfaltung nach Einsatzquote: (0,6 + 0,4 x Quote) / (0,6 + 0,4 x Liga-Mittel); beim Liga-Mittel genau 1. Quote 0 = etwa 0,72, Quote 1 = etwa 1,2. */
export function einsatzFaktor(quote: number): number {
  const q = Math.max(0, Math.min(1, quote));
  return (1 - EINSATZ_ANTEIL + EINSATZ_ANTEIL * q) / (1 - EINSATZ_ANTEIL + EINSATZ_ANTEIL * EINSATZ_QUOTE_MITTEL);
}

/** Verschiebung des Wachstumsfensters je Verlaufstyp in Jahren (Fruehbluehter schliesst frueher, Spaetzuender spaeter). */
const FENSTER_VERSCHIEBUNG: Readonly<Record<PlayerLifecycleRecord["verlauf"], number>> = {
  regel: 0,
  fruehbluether: -3,
  fruehabbau: 0,
  spaetzuender: 3,
  dauerlaeufer: 0,
};

/** Alters-Fenster des Wachstums: bis 20 voll, danach abnehmend, ab 30 zu. `verlauf` verschiebt das Fenster. */
export function ALTERS_FENSTER(alter: number, verlauf: PlayerLifecycleRecord["verlauf"] = "regel", stufe: AlterStufe = "neu6"): number {
  const a = alter - FENSTER_VERSCHIEBUNG[verlauf];
  const t = istNeu7Plus(stufe) ? FENSTER_NEU7 : FENSTER_NEU6;
  if (a <= 20) return t[0]!;
  if (a <= 23) return t[1]!;
  if (a <= 26) return t[2]!;
  if (a <= 29) return t[3]!;
  return 0;
}

/** Saison-Deckel nach Alter (Netto-Summe der zwoelf Attribute): bis 21 Jahre 40, 22 bis 23 Jahre 30, ab 24 Jahre 20 (wie "neu5"). Gilt nur bis "neu6"; "neu7" hat keinen harten Deckel (siehe `bremseStartNeu7`). */
export function DECKEL_NACH_ALTER(alter: number, stufe: AlterStufe = "neu6"): number {
  void stufe; // Wert fuer beide Stufen gleich; "neu7" nutzt ihn nur als Mass fuer den Beginn der weichen Bremse (60 %)
  if (alter <= 21) return 40;
  if (alter <= 23) return 30;
  return 20;
}

/**
 * NEU7: WEICHE BREMSE STATT HARTEM DECKEL (Chris, 20.12.: "ich will nicht immer so einen Deckel haben, ein Wunderkind soll sich richtig krass entwickeln").
 * Bis `bremseStartNeu7` Netto-Punkten je Saison (60 % des alten Deckels: 24 bis 21 Jahre, 18 bis 23, 12 ab 24) wirkt nichts. Danach schrumpft der Tageszuwachs mit
 * Faktor 1 / (1 + (Netto - Start) / Start): er faellt nie auf 0, es gibt keine Obergrenze, aber jeder weitere Punkt kostet mehr. Ueber die Saison gerechnet
 * (`bremseWeichNeu7`): Start + Start x (Wurzel(1 + 2 x Ueberschuss / Start) - 1); ein Wunderkind mit 97 Netto ungebremst endet bei etwa 64 (alter Deckel 40).
 */
export function bremseStartNeu7(alter: number, stufe: AlterStufe = "neu7"): number {
  return Math.round(DECKEL_NACH_ALTER(alter, "neu7") * 0.6 * (stufe === "neu8" ? BREMSE_MUL_NEU8 : 1));
}

/** "neu8" (Stellschraube 3): die weiche Bremse beginnt x1,5 spaeter (36 / 27 / 18 statt 24 / 18 / 12), Schub-Talente werden spaeter gebremst. */
export const BREMSE_MUL_NEU8 = 1.5;

const staffelWert = (staffel: ReadonlyArray<readonly [number, number]>, alter: number): number => (staffel.find(([bis]) => alter <= bis) ?? staffel[staffel.length - 1]!)[1];

/**
 * WACHSTUMSBREMSE (22.12., Stempel `wachstumsBremse`, `lib/resolve/wachstums-bremse.ts`, Doku `docs/regeln/wachstums-bremse.md`): Beginn derselben weichen Bremse frueher (Netto je Saison,
 * alte Skala). Chris 22.12.: Wiedergeborene starten tief und sollen ueber Jahre wieder hochkommen: wer jung ist und weit unter seinem Potenzial steht, wird spaeter gebremst
 * (Start + `jeLuecke` x Gesamtwert-Punkte Luecke ueber `frei`), wer nah am Potenzial oder aelter ist, frueh. Staffeln als [bis Alter, Wert], der letzte Eintrag gilt fuer alle
 * Aelteren. Ein Regler je Zeile, kein Deckel.
 */
export const WACHSTUMS_BREMSE: { start: Array<[bisAlter: number, start: number]>; frei: number; jeLuecke: Array<[bisAlter: number, je: number]> } = {
  start: [
    [21, 7],
    [23, 6],
    [Infinity, 5],
  ],
  frei: 15,
  jeLuecke: [
    [21, 1],
    [23, 0.8],
    [26, 0.5],
    [Infinity, 0],
  ],
};

/** Beginn der weichen Bremse mit dem Stempel `wachstumsBremse`; `luecke` = Potenzial minus Gesamtwert zu Saisonbeginn (alte Skala). */
export function wachstumsBremseStart(alter: number, luecke = 0): number {
  return staffelWert(WACHSTUMS_BREMSE.start, alter) + staffelWert(WACHSTUMS_BREMSE.jeLuecke, alter) * Math.max(0, luecke - WACHSTUMS_BREMSE.frei);
}

/** Tagesfaktor der weichen Bremse aus dem bisherigen Netto der Saison (1 bis zum Start, danach 1 / (1 + Ueberschuss / Start)). `start` nur mit Stempel `wachstumsBremse`. */
export function bremseFaktorNeu7(nettoBisher: number, alter: number, stufe: AlterStufe = "neu7", start: number = bremseStartNeu7(alter, stufe)): number {
  return nettoBisher <= start ? 1 : 1 / (1 + (nettoBisher - start) / start);
}

/** Saisonsumme nach der weichen Bremse, wenn ungebremst `netto` herauskaeme (gleiche Kurve wie der Tagesfaktor, geschlossen gerechnet; fuer den Benchmark). */
export function bremseWeichNeu7(netto: number, alter: number, stufe: AlterStufe = "neu7", start: number = bremseStartNeu7(alter, stufe)): number {
  return netto <= start ? netto : start + start * (Math.sqrt(1 + (2 * (netto - start)) / start) - 1);
}

/** Boden fuer Spieler im Abbau (Netto je Saison, Konzept Beschluss 19.12.). Alle anderen behalten die weiche Bremse von "neu5" (-10 bis -16). */
export const ALTERSABBAU_BODEN = -35;

/**
 * ABBAU JE SAISON (PM-Review 19.12. 23:20: nicht alle ab 30 gleich hart, manche halten sich, steiler erst ab etwa 33).
 * Netto = ABBAU_ANTEIL x Tempo des Spielers (Anteil des Gesamtwerts) x Gesamtwert x 7,1 x Jahres-Faktor x Alters-Faktor x Streuung.
 *   Jahres-Faktor  waechst mit jedem Abbaujahr (1 + 0,35 je Jahr).
 *   Alters-Faktor  bis 32 Jahre 1, dann steiler: 33 = 1,3, 34 = 1,6, ab 35 = 2,0.
 *   Streuung       je Spieler und Saison fest gewuerfelt (`altersAbbauStreuung`): rund 15 % halten sich (0,2), der Rest 0,35 bis 1,75.
 */
export const ABBAU_ANTEIL = 0.33;
const ABBAU_JAHRES_ZUWACHS = 0.35;

export function abbauAltersFaktor(alter: number): number {
  if (alter <= 32) return 1;
  if (alter === 33) return 1.3;
  if (alter === 34) return 1.6;
  return 2;
}

/** Streuung des Abbaus aus einer Zahl z in [0,1): 15 % halten sich, der Rest breit und nach oben offen (Mittel etwa 0,9). */
export function altersAbbauStreuung(z: number): number {
  if (z < 0.15) return 0.2;
  const u = (z - 0.15) / 0.85;
  return 0.35 + 1.4 * Math.pow(u, 1.4);
}

/** Zahl in [0,1) aus Spieler und Saison (fest, damit Buchung, Vorschau und Prognose dasselbe sehen). */
export function altersZufall(playerId: string, saisonId: string, salz: string): number {
  let h = 2166136261;
  const text = `${salz}:${playerId}:${saisonId}`;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** "neu8" (Stellschraube 4): Abbau x1,5, die Steigerung ab 33 (1,3 / 1,6 / 2,0) ebenfalls x1,5 auf den Aufschlag, ueber 60 Netto je Saison zaehlt der Rest nur noch halb. */
export const ABBAU_MUL_NEU8 = 1.5;
export const ABBAU_ALTERS_AUFSCHLAG_MUL_NEU8 = 1.5;
export const ALTERSABBAU_WEICH_AB_NEU8 = 60;
export const ALTERSABBAU_WEICH_ANTEIL_NEU8 = 0.5;

/** Alters-Faktor des Abbaus je Stufe: bis "neu7" 1 / 1,3 / 1,6 / 2,0; "neu8" mit dem Aufschlag ab 33 x1,5 (1,45 / 1,9 / 2,5). */
export function abbauAltersFaktorFuer(alter: number, stufe: AlterStufe = "neu7"): number {
  const f = abbauAltersFaktor(alter);
  return stufe === "neu8" && alter >= 33 ? 1 + (f - 1) * ABBAU_ALTERS_AUFSCHLAG_MUL_NEU8 : f;
}

/**
 * KADER-TRAINING (21.12. abends, Stempel `kaderTraining`, `lib/resolve/kader-training.ts`, Doku `docs/regeln/kader-training.md`): Alters-Fenster auf das Training (Budget je Spieltag) und die positive
 * Leistung der Kader-Spieler unter "neu8". Eichung am Ein-Saison-Test vom 21.12. abends: Training + Einsaetze + Anlage brachten im Kader rund +21 Attributpunkte je Spieler und Saison in JEDEM Alter,
 * der Welt-Weg (Ausland, Pool) nur im Mittel +3,6 (`WELT_GRUND_NEU8`); bei einem Fenster von im Mittel etwa 0,3 (Chris 21.12. 20:08: Liga-Netto -2,5 bis +5 je Spieler und Saison) liegt der Kader auf dem Welt-Weg plus kleinem Vorsprung (Modell `scripts/modell-entwicklung-welt-21-12.ts`: Kader-Mittel statt +13,6 nur noch knapp ueber dem Welt-Weg). Ein Regler je Zeile, kein Deckel:
 * (bis Alter, Faktor), der letzte Eintrag gilt fuer alle Aelteren. Die Altersabbau-Kurve selbst bleibt unveraendert (Stufe "neu8").
 */
export const KADER_TRAINING_NEU: ReadonlyArray<readonly [bisAlter: number, faktor: number]> = [
  [23, 0.37],
  [27, 0.35],
  [30, 0.3],
  [32, 0.25],
  [Infinity, 0.18],
];

/** Faktor des Alters-Fensters auf Training und positive Leistung (siehe `KADER_TRAINING_NEU`). */
export function kaderTrainingFaktor(alter: number): number {
  for (const [bis, faktor] of KADER_TRAINING_NEU) if (alter <= bis) return faktor;
  return KADER_TRAINING_NEU[KADER_TRAINING_NEU.length - 1]![1];
}

/**
 * Altersabbau einer Saison in Netto-Punkten (>= 0). Null vor dem Abbaustart und nach dem Karriereende (die Wiedergeburt A4 fehlt noch; ein
 * Ausgedienter bleibt auf seinem Stand). Boden: `ALTERSABBAU_BODEN` (hart -35 bis "neu7"); "neu8": weicher Boden, ueber `ALTERSABBAU_WEICH_AB_NEU8` zaehlt der Rest halb.
 */
export function altersAbbauSaisonNetto(input: {
  alter: number;
  abbauStart: number;
  karriereEnde: number;
  tempo: number;
  gesamtwert: number;
  streuung: number;
  stufe?: AlterStufe;
}): number {
  if (input.alter < input.abbauStart || input.alter > input.karriereEnde) return 0;
  const stufe = input.stufe ?? "neu7";
  const jahre = input.alter - input.abbauStart;
  const netto =
    ABBAU_ANTEIL *
    (stufe === "neu8" ? ABBAU_MUL_NEU8 : 1) *
    input.tempo *
    input.gesamtwert *
    NETTO_JE_GESAMTWERT *
    (1 + ABBAU_JAHRES_ZUWACHS * jahre) *
    abbauAltersFaktorFuer(input.alter, stufe) *
    input.streuung;
  if (stufe === "neu8") {
    const roh = Math.max(0, netto);
    const g = ALTERSABBAU_WEICH_AB_NEU8;
    return roh <= g ? roh : g + (roh - g) * ALTERSABBAU_WEICH_ANTEIL_NEU8;
  }
  return Math.min(-ALTERSABBAU_BODEN, Math.max(0, netto));
}

/** Entfaltung (Wachstum) einer Saison in Netto-Punkten (>= 0), nach dem Saison-Deckel (bis "neu6"; "neu7": ungebremst, die Bremse kommt je Spieltag). `luecke` = Potenzial minus Gesamtwert; `potenzial` (Gesamtwert-Skala) nur fuer "neu7". */
export function entfaltungSaisonNetto(input: {
  alter: number;
  entwicklung: PlayerLifecycleRecord["entwicklung"];
  verlauf: PlayerLifecycleRecord["verlauf"];
  luecke: number;
  potenzial?: number;
  stufe?: AlterStufe;
}): number {
  const stufe = input.stufe ?? "neu6";
  const fenster = ALTERS_FENSTER(input.alter, input.verlauf, stufe);
  if (fenster <= 0 || input.luecke <= 0) return 0;
  const rate = stufe === "neu8" ? ENTFALTUNG_RATE_NEU8[input.entwicklung] : stufe === "neu7" ? ENTFALTUNG_RATE_NEU7[input.entwicklung] : ENTFALTUNG_K * ENTFALTUNG_RATE[input.entwicklung];
  const netto = rate * potenzialFaktor(input.potenzial, stufe) * fenster * input.luecke * NETTO_JE_GESAMTWERT;
  // "neu7": kein harter Deckel; die weiche Bremse (`bremseFaktorNeu7`) wirkt je Spieltag auf die Summe der Saison (`saison-zuwachs-deckel.ts`)
  return istNeu7Plus(stufe) ? netto : Math.min(netto, DECKEL_NACH_ALTER(input.alter, stufe));
}

/**
 * Gewicht je Attribut im Altersabbau (1,0 = Grundsatz). Koerper zuerst, Kopf bleibt. Will und Determination steigen im Konzept leicht weiter
 * (-0,15 / -0,1); hier 0, damit der Abbau nie Zuwachs bucht.
 */
export const ABBAU_GEWICHT_JE_ATTRIBUT: Readonly<Record<PlayerGeneratorAttributeName, number>> = {
  power: 1.6,
  speed: 1.6,
  stamina: 1.5,
  health: 1.2,
  dexterity: 1.2,
  torment: 0.8,
  spirit: 0.5,
  awareness: 0.5,
  charisma: 0.4,
  intelligence: 0.1,
  will: 0,
  determination: 0,
} as Readonly<Record<PlayerGeneratorAttributeName, number>>;

/**
 * "neu8" (Stellschraube 5, Chris 21.12.: Diablo und Tyrael sollen nicht mit 10 Mio. Willenskraft und Entschlossenheit voll da bleiben): der Kopf baut mit ab, etwa
 * fuenfmal langsamer als der Koerper (Intelligenz 0,35, Wille 0,3, Entschlossenheit 0,3; Kraft, Tempo, Ausdauer 1,5 bis 1,6). Alles andere wie oben.
 */
export const ABBAU_GEWICHT_JE_ATTRIBUT_NEU8: Readonly<Record<PlayerGeneratorAttributeName, number>> = {
  ...ABBAU_GEWICHT_JE_ATTRIBUT,
  intelligence: 0.35,
  will: 0.3,
  determination: 0.3,
} as Readonly<Record<PlayerGeneratorAttributeName, number>>;

type Attribute = Partial<Record<PlayerGeneratorAttributeName, number>>;

/** Gesamtwert (OVR der Trainingsseite) aus den zwoelf Attributen, wie `rating` aus den Kernwerten (`computeCurrentAbilityScore`). */
export function gesamtwertAusAttributen(w: Attribute): number {
  const z = (a: PlayerGeneratorAttributeName) => w[a] ?? 0;
  return (
    computeCurrentAbilityScore({
      pow: (z("power") + z("health") + z("stamina")) / 3,
      spe: (z("speed") + z("dexterity") + z("awareness")) / 3,
      men: (z("intelligence") + z("awareness") + z("determination") + z("will")) / 4,
      soc: (z("charisma") + z("spirit") + z("torment")) / 3,
    }) ?? 0
  );
}

/**
 * Verteilt einen Entfaltungs-Zuwachs (>= 0) nach der Luft zur Obergrenze je Attribut (`deckel` - `wert`); nie ueber die Obergrenze.
 * Ohne Luft gibt es nichts.
 */
export function verteileEntfaltung(netto: number, wert: Attribute, deckel: Attribute): Attribute {
  const luft = (Object.keys(wert) as PlayerGeneratorAttributeName[]).map((a) => [a, Math.max(0, (deckel[a] ?? 99) - (wert[a] ?? 0))] as const);
  const summe = luft.reduce((s, [, l]) => s + l, 0);
  const aus: Attribute = {};
  if (netto <= 0 || summe <= 0) return aus;
  for (const [a, l] of luft) {
    const anteil = Math.min(l, (netto * l) / summe);
    if (anteil > 0) aus[a] = anteil;
  }
  return aus;
}

/** Verteilt einen Altersabbau (>= 0) nach Koerper-Gewicht mal Wert je Attribut: Kraft, Tempo und Ausdauer zuerst, der Kopf kaum. */
export function verteileAltersAbbau(netto: number, wert: Attribute, stufe: AlterStufe = "neu7"): Attribute {
  const gewicht = stufe === "neu8" ? ABBAU_GEWICHT_JE_ATTRIBUT_NEU8 : ABBAU_GEWICHT_JE_ATTRIBUT;
  const g = (Object.keys(wert) as PlayerGeneratorAttributeName[]).map((a) => [a, (gewicht[a] ?? 0) * (wert[a] ?? 0)] as const);
  const summe = g.reduce((s, [, x]) => s + x, 0);
  const aus: Attribute = {};
  if (netto <= 0 || summe <= 0) return aus;
  for (const [a, x] of g) {
    const anteil = (netto * x) / summe;
    if (anteil > 0) aus[a] = Math.min(anteil, Math.max(0, (wert[a] ?? 0) - 1));
  }
  return aus;
}
