/**
 * STUFENFARBE (Chris, 07.12.): „kannst du auch hier bei der vorschau das farblich markieren … top farbe ist blau -> dann grün ->
 * gelb -> orange -> rot grob gesagt“. EINE Farbfunktion fuer jede Stelle, die einen Wert oder einen Nebel-Bereich zeigt
 * (Spielerliste, Transfermarkt, Draft, Vergleich, Scouting). Reine Anzeige, keine Wertung.
 *
 * REGELN
 *  - Massgeblich ist die UNTERGRENZE des sichtbaren Bereichs (bzw. der exakte Wert). Zwei Spieler mit gleichem sichtbaren
 *    Bereich haben dieselbe Farbe, egal wie ihr wahrer Wert liegt: die Farbe verraet nichts Verdecktes.
 *  - Die Skala gilt je Spalte (OVR, POW/SPE/MEN/SOC, jede der 20 Disziplinen, jedes Attribut), ist fuer alle Teams gleich
 *    und richtet sich nach der Liga-Verteilung der WAHREN Werte aller Spieler: fuenf Fuenftel (Quintile). Die vier
 *    Schwellen sind eine Gesamtstatistik der Liga, kein Wert eines einzelnen Spielers.
 *  - Blau = oberes Fuenftel, dann gruen, gelb, orange, rot = unteres Fuenftel.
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

/** Quintil-Schwellen eines Wertepools; `null` bei zu wenig Werten oder ohne Spreizung (dann keine Farbe, keine Erfindung). */
export function stufenSchwellenAusPool(pool: ReadonlyArray<number | null | undefined>): StufenSchwellenSpalte | null {
  const werte = pool.filter(endlich).sort((a, b) => a - b);
  if (werte.length < 5 || werte[0] === werte[werte.length - 1]) return null;
  const n = werte.length;
  const s = (k: number) => werte[Math.min(n - 1, Math.floor((n * k) / 5))]!;
  return [s(1), s(2), s(3), s(4)];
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

/** Pools der Liga aus den Spielern (POW/SPE/MEN/SOC, Disziplinen, Attribute; OVR nur, wenn der Aufrufer es mitgibt). */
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

/** Klasse fuer einen Nebel-Wert der Markt-Sicht (`SichtWert`): Untergrenze `von`, exakt ist `von === bis`. */
export function stufenKlasseFuerSichtWert(
  wert: { von: number | null } | null | undefined,
  spalte: string,
  schwellen: StufenSchwellen | null | undefined,
): string {
  return stufenKlasseFuer(wert?.von, spalte, schwellen);
}
