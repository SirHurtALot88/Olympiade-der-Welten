/**
 * STUFENFARBE (Chris, 07.12.): „kannst du auch hier bei der vorschau das farblich markieren … top farbe ist blau -> dann grün ->
 * gelb -> orange -> rot grob gesagt“. EINE Farbfunktion fuer jede Stelle, die einen Wert oder einen Nebel-Bereich zeigt
 * (Spielerliste, Transfermarkt, Draft, Vergleich, Scouting). Reine Anzeige, keine Wertung.
 *
 * REGELN
 *  - Massgeblich ist die UNTERGRENZE des sichtbaren Bereichs (bzw. der exakte Wert). Zwei Spieler mit gleichem sichtbaren
 *    Bereich haben dieselbe Farbe, egal wie ihr wahrer Wert liegt: die Farbe verraet nichts Verdecktes.
 *  - Die Skala gilt je Spalte (OVR, POW/SPE/MEN/SOC, jede der 20 Disziplinen), ist fuer alle Teams gleich und richtet sich
 *    nach der Verteilung der WAHREN Werte des ganzen Spielerpools ueber alle Ligen. Die vier Schwellen sind eine
 *    Gesamtstatistik, kein Wert eines einzelnen Spielers.
 *  - EINE Regel fuer die ganze App (Chris, 16.12.): oberste 10 % blau, naechste 20 % gruen, mittlere 40 % gelb, naechste
 *    20 % orange, unterste 10 % rot (`STUFEN_ANTEILE`). Blau heisst also „gehoert zu den besten 10 % der Vergleichsgruppe“,
 *    unabhaengig davon, ob das 90 oder 48 ist. Vergleichsgruppe: Spielerlisten und Markt der ganze Spielerpool aller Ligen;
 *    Depth Chart und Team-Ansichten die eigene Liga (`team-seite-modell.ts`, dieselben Anteile).
 *  - Ausnahme: Attribute (0 bis 100) behalten die feste Skala `ABSOLUT_SCHWELLEN` (Chris, 16.12.).
 */
import type { Player } from "@/lib/data/olyDataTypes";

export type StufenFarbe = "blau" | "gruen" | "gelb" | "orange" | "rot";

/** Von der besten zur schlechtesten Stufe. */
export const STUFEN_FARBEN: readonly StufenFarbe[] = ["blau", "gruen", "gelb", "orange", "rot"];

/** Untergrenzen der Stufen orange, gelb, gruen, blau (aufsteigend). */
export type StufenSchwellenSpalte = readonly [number, number, number, number];
export type StufenSchwellen = Readonly<Record<string, StufenSchwellenSpalte>>;

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/** Spaltenschluessel: "ovr", "pow".."soc", "d:<disziplinId>", "a:<attributKey>". */
export const spalteDisziplin = (disziplinId: string) => `d:${disziplinId}`;
export const spalteAttribut = (attributKey: string) => `a:${attributKey}`;
export const ACHSEN_SPALTEN = ["pow", "spe", "men", "soc"] as const;

/**
 * Anteile der Stufen von oben (Chris, 16.12.): blau 10 %, gruen 20 %, gelb 40 %, orange 20 %, rot 10 %.
 * `STUFEN_QUANTILE` sind die Grenzen von unten: unter 10 % rot, bis 30 % orange, bis 70 % gelb, bis 90 % gruen, darueber blau.
 * Die Team-Seite (`LIGA_FARB_GRENZEN`) liest dieselben Zahlen.
 */
export const STUFEN_ANTEILE = { blau: 0.1, gruen: 0.2, gelb: 0.4, orange: 0.2, rot: 0.1 } as const;
export const STUFEN_QUANTILE = [0.1, 0.3, 0.7, 0.9] as const;

/** Stufe aus dem Anteil der Vergleichswerte, die STRIKT besser sind (0 = bester). Dieselbe Regel für Ränge und Pools. */
export function stufeAusAnteil(anteilBesser: number): StufenFarbe {
  if (anteilBesser < STUFEN_QUANTILE[0]) return "blau";
  if (anteilBesser < STUFEN_QUANTILE[1]) return "gruen";
  if (anteilBesser < STUFEN_QUANTILE[2]) return "gelb";
  if (anteilBesser < STUFEN_QUANTILE[3]) return "orange";
  return "rot";
}

/** Schwellen (10/30/70/90-%-Quantile) eines Wertepools; `null` bei zu wenig Werten oder ohne Spreizung (dann keine Farbe, keine Erfindung). */
export function stufenSchwellenAusPool(pool: ReadonlyArray<number | null | undefined>): StufenSchwellenSpalte | null {
  const werte = pool.filter(endlich).sort((a, b) => a - b);
  if (werte.length < 5 || werte[0] === werte[werte.length - 1]) return null;
  const n = werte.length;
  const s = (q: number) => werte[Math.min(n - 1, Math.floor(n * q))]!;
  return [s(STUFEN_QUANTILE[0]), s(STUFEN_QUANTILE[1]), s(STUFEN_QUANTILE[2]), s(STUFEN_QUANTILE[3])];
}

/** Schwellen aller Spalten aus Pools je Spalte. */
export function baueStufenSchwellen(pools: Readonly<Record<string, ReadonlyArray<number | null | undefined>>>): StufenSchwellen {
  const aus: Record<string, StufenSchwellenSpalte> = {};
  for (const [spalte, pool] of Object.entries(pools)) {
    const s = stufenSchwellenAusPool(pool);
    if (s) aus[spalte] = s;
  }
  return aus;
}

/** Pools des Spielerpools aus den Spielern (POW/SPE/MEN/SOC, Disziplinen, Attribute; OVR nur, wenn der Aufrufer es mitgibt). */
export function ligaPoolsAusSpielern(
  spieler: ReadonlyArray<Pick<Player, "coreStats" | "disciplineRatings" | "attributeSheetStats">>,
  disziplinIds: readonly string[],
  attributKeys: readonly string[],
): Record<string, number[]> {
  const pools: Record<string, number[]> = {};
  const lege = (spalte: string, wert: unknown) => {
    if (endlich(wert)) (pools[spalte] ??= []).push(wert);
  };
  for (const p of spieler) {
    for (const a of ACHSEN_SPALTEN) lege(a, p.coreStats?.[a]);
    for (const id of disziplinIds) lege(spalteDisziplin(id), p.disciplineRatings?.[id]);
    const sheet = p.attributeSheetStats as unknown as Record<string, unknown> | undefined;
    for (const key of attributKeys) lege(spalteAttribut(key), sheet?.[key]);
  }
  return pools;
}

/** Farbe nach Untergrenze des sichtbaren Bereichs bzw. exaktem Wert; `null` ohne Wert oder ohne Skala. */
export function stufenFarbe(untergrenze: number | null | undefined, schwellen: StufenSchwellenSpalte | null | undefined): StufenFarbe | null {
  if (!endlich(untergrenze) || !schwellen) return null;
  if (untergrenze >= schwellen[3]) return "blau";
  if (untergrenze >= schwellen[2]) return "gruen";
  if (untergrenze >= schwellen[1]) return "gelb";
  if (untergrenze >= schwellen[0]) return "orange";
  return "rot";
}

/** Komfort: Farbe einer Spalte direkt aus der Schwellen-Tabelle. */
export function stufenFarbeFuerSpalte(untergrenze: number | null | undefined, spalte: string, schwellen: StufenSchwellen | null | undefined): StufenFarbe | null {
  return stufenFarbe(untergrenze, schwellen?.[spalte]);
}

/**
 * FESTE Skala für Attributwerte 0 bis 100 (Chris, 16.12.): nicht die Liga-Verteilung. Blau erst ab 80, grün ab 60,
 * gelb ab 45 (Mittelfeld), orange ab 30, rot darunter. Dieselben Grenzen wie die Eignungsfarbe (`team-seite-modell.ts`).
 */
export const ABSOLUT_SCHWELLEN: StufenSchwellenSpalte = [30, 45, 60, 80];

/** CSS-Klasse nach der festen 0-bis-100-Skala; leer ohne Wert. */
export function absoluteStufenKlasse(wert: number | null | undefined): string {
  return stufenKlasse(stufenFarbe(wert, ABSOLUT_SCHWELLEN));
}

/** CSS-Klasse (siehe `app/globals.css`, Block „Stufenfarbe“); leer ohne Farbe. */
export function stufenKlasse(farbe: StufenFarbe | null): string {
  return farbe ? `sf-${farbe}` : "";
}

/** Klasse direkt aus Untergrenze + Spalte (die haeufigste Aufrufform in den Seiten). */
export function stufenKlasseFuer(untergrenze: number | null | undefined, spalte: string, schwellen: StufenSchwellen | null | undefined): string {
  return stufenKlasse(stufenFarbeFuerSpalte(untergrenze, spalte, schwellen));
}

/** Skala fuer Markt und Draft (nur POW/SPE/MEN/SOC und Disziplinen; dort gibt es keine Attribut-Zahlen und kein OVR). */
export function ligaStufenSchwellenFuerMarkt(
  spieler: ReadonlyArray<Pick<Player, "coreStats" | "disciplineRatings" | "attributeSheetStats">>,
  disziplinIds: readonly string[],
): StufenSchwellen {
  return baueStufenSchwellen(ligaPoolsAusSpielern(spieler, disziplinIds, []));
}

/**
 * Sieben-Stufen-Grenzen je Spalte (POW/SPE/MEN/SOC und Disziplinen) aus einem Spielerpool, fuer `stufeFuer({ grenzen })`
 * (Farbkonzept Abschnitt 8: Markt und Scouting auf der einen Stelle). Spalten ohne Spreizung oder mit weniger als 5 Werten fehlen: dann keine Farbe.
 */
export function ligaStufenGrenzen7FuerMarkt(
  spieler: ReadonlyArray<Pick<Player, "coreStats" | "disciplineRatings" | "attributeSheetStats">>,
  disziplinIds: readonly string[],
): Readonly<Record<string, readonly number[]>> {
  const aus: Record<string, readonly number[]> = {};
  for (const [spalte, pool] of Object.entries(ligaPoolsAusSpielern(spieler, disziplinIds, []))) {
    const g = stufe7GrenzenAusFeld(pool);
    if (g) aus[spalte] = g;
  }
  return aus;
}

/** Klasse fuer einen Nebel-Wert der Markt-Sicht (`SichtWert`): Untergrenze `von`, exakt ist `von === bis`. */
export function stufenKlasseFuerSichtWert(
  wert: { von: number | null; schaetzung?: number | null; ausSpanne?: boolean } | null | undefined,
  spalte: string,
  schwellen: StufenSchwellen | null | undefined,
): string {
  return stufenKlasseFuer(wert?.ausSpanne ? wert.schaetzung : wert?.von, spalte, schwellen);
}

/* ========================================================================================================================
 * FARBKONZEPT (Chris, 19.12., freigegeben, `docs/regeln/farbkonzept.md`): SIEBEN Stufen in fuenf Farben, drei Skalen,
 * EINE Funktion `stufeFuer`. Reine Anzeige. Die fuenf Farben und ihre Anteile 10/20/40/20/10 bleiben (oben); neu sind die
 * Halbstufen bei Gruen und Orange und die Kaestchen-Art C (FM-Art: je weiter von der Mitte, desto kraeftiger).
 * Die alten 5er-Funktionen oben bleiben bis zum Umbau der letzten Seite bestehen (Plan Abschnitt 10).
 * ====================================================================================================================== */

/** Stufe 1 (Spitze) bis 7 (sehr schwach). */
export type Stufe7 = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const STUFEN_7: readonly Stufe7[] = [1, 2, 3, 4, 5, 6, 7];

/** Farbe je Stufe: Blau, Gruen, Gruen, Gelb, Orange, Orange, Rot. */
export const STUFE7_FARBE: readonly StufenFarbe[] = ["blau", "gruen", "gruen", "gelb", "orange", "orange", "rot"];
export const STUFE7_NAME: readonly string[] = ["Spitze", "Sehr stark", "Stark", "Mittelfeld", "Schwächer", "Schwach", "Sehr schwach"];

/**
 * Kaestchen-Art C „FM-Art“ (Chris, 19.12.): `voll` = gefuellt, `rahmen` = Rahmen mit leichter Toenung, `zahl` = nur die Zahl.
 * Je weiter ein Wert von der Mitte weg ist, desto kraeftiger. Die Art steht NUR hier (Wächter `tests/farbkonzept-eine-stelle.test.ts`).
 */
export type KaestchenArt = "voll" | "rahmen" | "zahl";
export const STUFE7_ART: readonly KaestchenArt[] = ["voll", "voll", "rahmen", "zahl", "rahmen", "voll", "voll"];

/** Anteil der STRIKT Besseren, unter dem Stufe 1 bis 6 gilt (sonst 7): 10 / 20 / 30 / 70 / 80 / 90 %. */
export const STUFE7_ANTEILE: readonly number[] = [0.1, 0.2, 0.3, 0.7, 0.8, 0.9];

/** Feste Untergrenzen der Stufen 1 bis 6 fuer Attribute 0 bis 100 (Chris, 16.12. 80/60/45/30, Halbstufen 70 und 38 neu). */
export const ATTRIBUT_GRENZEN_7: readonly number[] = [80, 70, 60, 45, 38, 30];

/**
 * Belastung (Training, 0 bis 100, weniger ist besser) auf der Skala „Fest“: negierte Untergrenzen der Stufen 1 bis 6 fuer `wenigerIstBesser`.
 * Bis 12 Spitze, bis 25 sehr stark (kein Verletzungsrisiko), bis 37 stark, bis 50 Mittelfeld, bis 65 schwaecher, bis 80 schwach, darueber sehr schwach (am Limit).
 * Aufruf: `stufeFuer({ wert: fatigue, skala: "fest", grenzen: BELASTUNG_GRENZEN_7, wenigerIstBesser: true })`.
 */
export const BELASTUNG_GRENZEN_7: readonly number[] = [-12, -25, -37, -50, -65, -80];

/**
 * Abdeckung im Draft (Chris, 24.12.): Spieler gegen gebrauchte Plaetze einer Disziplin. Wert = Spieler minus Plaetze, Skala „Fest“:
 * mehr als genug blau, genau genug gruen, einer fehlt gelb, zwei fehlen orange, mehr rot.
 */
export const ABDECKUNG_GRENZEN_7: readonly number[] = [1, 0, 0, -1, -2, -2];

/** Die drei Skalen: `absolut` = alle Spieler im Spiel, `liga` = beste sechs je Kader der eigenen Liga bzw. die Teams der Liga, `fest` = feste Grenzen. */
export type StufenSkala = "absolut" | "liga" | "fest";
export const SKALA_SCHILD: Readonly<Record<StufenSkala, string>> = { absolut: "Absolut", liga: "Liga", fest: "Fest" };

/** Mindestgroesse eines Vergleichsfelds; darunter keine Farbe, keine Erfindung. */
export const STUFE7_MIN_FELD = 5;

/** Stufe aus sechs absteigenden Untergrenzen (`>=` Grenze 1 = Stufe 1 usw.). */
export function stufe7AusGrenzen(wert: number, grenzen: readonly number[]): Stufe7 {
  for (let i = 0; i < 6; i++) if (wert >= grenzen[i]!) return (i + 1) as Stufe7;
  return 7;
}

/** Stufe aus dem Anteil der STRIKT Besseren im Vergleichsfeld (0 = bester). */
export function stufe7AusAnteil(anteilBesser: number): Stufe7 {
  for (let i = 0; i < 6; i++) if (anteilBesser < STUFE7_ANTEILE[i]!) return (i + 1) as Stufe7;
  return 7;
}

/**
 * Sechs Untergrenzen aus einem Vergleichsfeld (fuer Listen mit vielen Zellen: einmal rechnen, dann `stufeFuer({ grenzen })`).
 * Gleiches Ergebnis wie das Zaehlen im Feld. `wenigerIstBesser`: kleine Werte sind gut, die Grenzen sind dann Obergrenzen
 * (`stufeFuer` rechnet dann mit negierten Werten). `null` bei zu kleinem oder spreizungslosem Feld.
 */
export function stufe7GrenzenAusFeld(feld: ReadonlyArray<number | null | undefined>, wenigerIstBesser = false): number[] | null {
  const w = feld.filter(endlich).map((x) => (wenigerIstBesser ? -x : x)).sort((a, b) => b - a);
  if (w.length < STUFE7_MIN_FELD || w[0] === w[w.length - 1]) return null;
  return STUFE7_ANTEILE.map((a) => w[Math.max(0, Math.ceil(a * w.length) - 1)]!);
}

export type StufenErgebnis = {
  stufe: Stufe7;
  farbe: StufenFarbe;
  art: KaestchenArt;
  name: string;
  /** Platz im Vergleichsfeld (1 = bester), nur wenn ein Feld uebergeben wurde. */
  rang?: number;
  /** Groesse des Vergleichsfelds, nur mit Feld. */
  n?: number;
};

export type StufeFuerEingabe = {
  /** Der Wert; bei Nebel die UNTERGRENZE des sichtbaren Bereichs (nie der wahre Wert). */
  wert: number | null | undefined;
  skala: StufenSkala;
  /** Vergleichsfeld: `absolut` alle Spieler der Spalte, `liga` die besten sechs je Kader der Liga bzw. alle Teams der Liga. */
  feld?: ReadonlyArray<number | null | undefined>;
  /** Alternativ: vorgerechnete Grenzen (`stufe7GrenzenAusFeld`) oder bei `fest` die festen Grenzen (Standard: Attribute). */
  grenzen?: readonly number[] | null;
  /** Rang 1 und „weniger ist besser“ (Kosten, Gehalt): die Stufe richtet sich nach „gut fuer mich“, nie nach „gross“. */
  wenigerIstBesser?: boolean;
};

/**
 * DIE eine Stelle fuer „wie gut?“ (Farbkonzept Abschnitt 8). Liefert Stufe 1 bis 7, Farbe und Kaestchen-Art oder `null`
 * (kein Wert, kein Feld, weniger als 5 Vergleichswerte, keine Spreizung): dann keine Farbe.
 */
export function stufeFuer(e: StufeFuerEingabe): StufenErgebnis | null {
  if (!endlich(e.wert)) return null;
  const sign = e.wenigerIstBesser ? -1 : 1;
  const wert = sign * e.wert;
  let stufe: Stufe7;
  let rang: number | undefined;
  let n: number | undefined;
  if (e.skala === "fest") {
    // Feste Grenzen gelten fuer Werte, bei denen Hoeher gut ist; bei „weniger ist besser“ muessen sie negiert uebergeben werden.
    stufe = stufe7AusGrenzen(wert, e.grenzen ?? ATTRIBUT_GRENZEN_7);
  } else if (e.grenzen) {
    stufe = stufe7AusGrenzen(wert, e.grenzen);
  } else if (e.feld) {
    const feld = e.feld.filter(endlich);
    if (feld.length < STUFE7_MIN_FELD || Math.min(...feld) === Math.max(...feld)) return null;
    const besser = feld.filter((x) => sign * x > wert).length;
    stufe = stufe7AusAnteil(besser / feld.length);
    rang = besser + 1;
    n = feld.length;
  } else {
    return null;
  }
  return { stufe, farbe: STUFE7_FARBE[stufe - 1]!, art: STUFE7_ART[stufe - 1]!, name: STUFE7_NAME[stufe - 1]!, ...(rang ? { rang, n } : {}) };
}

/** CSS-Klassen eines Kaestchens: Farbe und Art (`app/globals.css`, Block „WertKaestchen“). */
export function kaestchenKlasse(erg: StufenErgebnis | null): string {
  return erg ? `wk-${erg.farbe} wk-${erg.art}` : "wk-leer";
}

/** CSS-Klassen eines Kaestchens fuer eine feste Stufe 1 bis 7 (Legenden); sonst `kaestchenKlasse`. */
export function kaestchenKlasseFuerStufe(stufe: Stufe7): string {
  return `wk-${STUFE7_FARBE[stufe - 1]} wk-${STUFE7_ART[stufe - 1]}`;
}

/** Klassen eines Kästchens, dessen Stufe schon gerechnet ist (Server-Sicht liefert `kaestchenKlasse`); im Nebel gestrichelt. */
export function fertigesKaestchen(klasse: string, nebel: boolean): string {
  return ["wk", klasse, nebel ? "wk-nebel" : ""].filter(Boolean).join(" ");
}

/** Text fuer das Ueberfahren eines Kaestchens: Stufe, Platz im Vergleichsfeld, Skala. */
export function stufeErklaerung(erg: StufenErgebnis | null, skala: StufenSkala, feldName?: string): string {
  if (!erg) return "Kein Vergleich möglich";
  const platz = erg.rang && erg.n ? ` · Platz ${erg.rang} von ${erg.n}` : "";
  const wo = skala === "liga" ? `in ${feldName ?? "der Liga"}` : skala === "absolut" ? "unter allen Spielern" : "nach festen Grenzen";
  return `${erg.name} ${wo}${platz} · Skala ${SKALA_SCHILD[skala]}`;
}

/** Vergleichsfeld „Liga“ fuer Spieler (Farbkonzept Abschnitt 3): die besten `k` (Standard 6) Werte je Kader, alle Kader der Liga zusammen. */
export function ligaFeldAusKadern(kaderWerte: ReadonlyArray<ReadonlyArray<number | null | undefined>>, k = 6): number[] {
  const aus: number[] = [];
  for (const kader of kaderWerte) aus.push(...kader.filter(endlich).sort((a, b) => b - a).slice(0, k));
  return aus;
}
