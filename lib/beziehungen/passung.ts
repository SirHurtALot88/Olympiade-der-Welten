/**
 * PASSUNG (26.12., Paket M2 der Spur Menschen, Freundschaft F1): wer mit wem kann. Konzept „Freundschaften und Streit im Team“ (23.12.),
 * Regeln und Beispiele in `docs/design/passung-26-12.md`.
 *
 * REIN: zwei Spieler rein, Punkte und Gruende in Worten raus. Nichts wird gespeichert, gebucht oder angezeigt; gespeichert bleibt allein der
 * Beziehungswert (`spieler-beziehungen.ts`). Die Passung sagt nur, wie schnell aus gemeinsamen Erlebnissen Freundschaft oder Streit wird
 * (Zusammenwachsen: Paket M3). Sie beruehrt keine Wertung.
 *
 * Jeder Grund zaehlt einen Punkt: ab +2 „passt“, ab -2 „reibt sich“, dazwischen „neutral“. Symmetrisch: A zu B = B zu A.
 * Die Gruende nennen nie Zahlen (Charakterwerte fremder Spieler sind verdeckt).
 *
 * Gleiche Heimat und gleiche Gilde stehen im Konzept, fehlen hier noch: es gibt sie nicht als Feld am Spieler.
 */
import voelkerJson from "@/data/source/voelker-verhaeltnis.json";
import type { LorePaar, LoreStufe } from "@/lib/beziehungen/lore-beziehungen";
import type { Player } from "@/lib/data/olyDataTypes";
import {
  PERSOENLICHKEIT_AUFFAELLIG,
  charakterAbstand,
  persoenlichkeitVon,
  type PersoenlichkeitsSpieler,
  type PersoenlichkeitsWerte,
} from "@/lib/persoenlichkeit/persoenlichkeit-kern";

/**
 * Unteres bzw. oberes Drittel des Abstands (Kabine-Tafel), gemessen am 26.12. an den 4.268 Paaren innerhalb der 40 Kader:
 * Drittelgrenzen 13,4 und 18,1. Feste Zahlen, damit sich die Passung eines Paars nicht mit dem Kader der anderen aendert.
 */
export const PASSUNG_AEHNLICH_BIS = 13.5;
export const PASSUNG_ANDERS_AB = 18;
/** Ab diesem Stand „passt“, ab dem negativen „reibt sich“. */
export const PASSUNG_SCHWELLE = 2;

/** Charakterwert „hoch“ bzw. „niedrig“: dieselben Grenzen, ab denen er im Spiel als auffaellig gilt (63 / 37). */
const HOCH = 50 + PERSOENLICHKEIT_AUFFAELLIG;
const NIEDRIG = 50 - PERSOENLICHKEIT_AUFFAELLIG;

export type PassungGrundId =
  | "aehnlich"
  | "ganz-anders"
  | "teamdienlich"
  | "hitzkoepfe"
  | "fuehrt-folgt"
  | "rampenlicht"
  | "volk-gleich"
  | "volk-verbunden"
  | "volk-feindlich"
  | "fair-dreckig"
  | "gut-boese";

export type PassungGrund = { id: PassungGrundId; punkte: 1 | -1; text: string };

export type PassungWort = "passt" | "neutral" | "reibt-sich";
export const PASSUNG_WORT_NAME: Readonly<Record<PassungWort, string>> = { passt: "passt", neutral: "neutral", "reibt-sich": "reibt sich" };

export type Passung = {
  punkte: number;
  wort: PassungWort;
  gruende: PassungGrund[];
  /** Was die Vorgeschichte sagt (zaehlt keinen Punkt, sie steckt schon im Beziehungswert). */
  geschichte: string | null;
};

export type PassungSpieler = PersoenlichkeitsSpieler & Partial<Pick<Player, "race">>;

/** Die Vorgeschichte eines Paars, richtungslos gelesen (`loreBeziehungPaare`). */
export type PassungGeschichte = Pick<LorePaar, "aZuB" | "bZuA" | "anlass">;

type Voelker = { mehrzahl: Record<string, string>; gegenAlle: string[]; feindlich: string[][]; verbunden: string[][] };
const VOELKER = voelkerJson as Voelker;

const GUTE_STUFEN: ReadonlySet<LoreStufe> = new Set<LoreStufe>(["bekannter", "freund", "bund"]);

/** +1 verbindet, -1 trennt, 0 weder noch oder beides (eine Seite mag, die andere nicht). */
function tonDerGeschichte(g: PassungGeschichte): -1 | 0 | 1 {
  const stufen = [g.aZuB, g.bZuA].filter((s): s is LoreStufe => s != null);
  if (stufen.length === 0) return 0;
  if (stufen.every((s) => GUTE_STUFEN.has(s))) return 1;
  if (stufen.every((s) => !GUTE_STUFEN.has(s))) return -1;
  return 0;
}

/** Hoechstens ein Punkt aus dem Volk. Gleiches Volk geht vor (auch zwei Voidborn halten zusammen). */
function volkGrund(a: string | null | undefined, b: string | null | undefined): PassungGrund | null {
  if (!a || !b) return null;
  const mz = (v: string) => VOELKER.mehrzahl[v] ?? v;
  if (a === b) return { id: "volk-gleich", punkte: 1, text: `gleiches Volk (beide ${mz(a)})` };
  const niemandMag = VOELKER.gegenAlle.find((v) => v === a || v === b);
  if (niemandMag) return { id: "volk-feindlich", punkte: -1, text: `neben ${mz(niemandMag)} sitzt niemand gern` };
  const [x, y] = [mz(a), mz(b)].sort((p, q) => p.localeCompare(q, "de"));
  const passend = (gruppen: string[][]) => gruppen.some((g) => g.includes(a) && g.includes(b));
  if (passend(VOELKER.feindlich)) return { id: "volk-feindlich", punkte: -1, text: `${x} und ${y} mögen sich nicht` };
  if (passend(VOELKER.verbunden)) return { id: "volk-verbunden", punkte: 1, text: `${x} und ${y} halten zusammen` };
  return null;
}

const moralVon = (gesinnung: string | null | undefined) => String(gesinnung ?? "").split("-")[1] ?? "";

function charakterGruende(a: PersoenlichkeitsWerte, b: PersoenlichkeitsWerte): PassungGrund[] {
  const gruende: PassungGrund[] = [];
  const plus = (id: PassungGrundId, text: string) => gruende.push({ id, punkte: 1, text });
  const minus = (id: PassungGrundId, text: string) => gruende.push({ id, punkte: -1, text });
  const beide = (pruefe: (w: PersoenlichkeitsWerte) => boolean) => pruefe(a) && pruefe(b);
  const gegensatz = (k: keyof PersoenlichkeitsWerte) => (a[k] >= HOCH && b[k] <= NIEDRIG) || (b[k] >= HOCH && a[k] <= NIEDRIG);

  const abstand = charakterAbstand(a, b);
  if (abstand <= PASSUNG_AEHNLICH_BIS) plus("aehnlich", "ticken ähnlich");
  else if (abstand >= PASSUNG_ANDERS_AB) minus("ganz-anders", "ticken ganz anders");
  if (beide((w) => w.TEA >= HOCH)) plus("teamdienlich", "beide teamdienlich");
  if (gegensatz("FUE")) plus("fuehrt-folgt", "einer führt, der andere folgt gern");
  if (beide((w) => w.AGG >= HOCH)) minus("hitzkoepfe", "zwei Hitzköpfe");
  if (beide((w) => w.RAM >= HOCH && (w.EHR >= HOCH || w.FUE >= HOCH))) minus("rampenlicht", "zwei wollen ins Rampenlicht");
  if (gegensatz("FAI")) minus("fair-dreckig", "fair gegen dreckig");
  return gruende;
}

export function passungWortFuer(punkte: number): PassungWort {
  if (punkte >= PASSUNG_SCHWELLE) return "passt";
  return punkte <= -PASSUNG_SCHWELLE ? "reibt-sich" : "neutral";
}

/** Was die Passung von einem Spieler liest, wenn die neun Werte schon gerechnet sind. */
export type PassungSeite = { werte: PersoenlichkeitsWerte; race?: string | null; alignment?: string | null };

export function passungAusWerten(a: PassungSeite, b: PassungSeite, optionen: { geschichte?: PassungGeschichte | null } = {}): Passung {
  const gruende = charakterGruende(a.werte, b.werte);
  const geschichte = optionen.geschichte ?? null;
  const ton = geschichte ? tonDerGeschichte(geschichte) : 0;

  const volk = volkGrund(a.race, b.race);
  if (volk && ton !== -volk.punkte) gruende.push(volk);

  const moral = [moralVon(a.alignment), moralVon(b.alignment)];
  if (moral.includes("G") && moral.includes("B")) gruende.push({ id: "gut-boese", punkte: -1, text: "Gesinnung gut gegen böse" });

  // Erst was verbindet, dann was trennt; innerhalb in fester Reihenfolge.
  gruende.sort((x, y) => y.punkte - x.punkte);
  const punkte = gruende.reduce((s, g) => s + g.punkte, 0);
  // Chris' eigene Paare beginnen ihren Anlass selbst mit „Aus der Vorgeschichte: “.
  const anlass = geschichte?.anlass.replace(/^Aus der Vorgeschichte: /, "");
  const vorgeschichte = geschichte && ton !== 0 ? `${ton > 0 ? "Vorgeschichte verbindet" : "Vorgeschichte trennt"}: ${anlass}` : null;
  return { punkte, wort: passungWortFuer(punkte), gruende, geschichte: vorgeschichte };
}

/**
 * Die Passung zweier Spieler. `geschichte` = ihr Paar aus den Spielergeschichten (falls es eines gibt): sagt sie das Gegenteil der
 * Voelker-Tabelle, gilt die Geschichte und der Volk-Punkt entfaellt.
 */
export function passungVon(a: PassungSpieler, b: PassungSpieler, optionen: { geschichte?: PassungGeschichte | null } = {}): Passung {
  const seite = (p: PassungSpieler): PassungSeite => ({ werte: persoenlichkeitVon(p).werte, race: p.race, alignment: p.alignment });
  return passungAusWerten(seite(a), seite(b), optionen);
}

/** Nachschlagen der Vorgeschichte je Paar (in beliebiger Reihenfolge), richtig herum gedreht. */
export function passungGeschichten(paare: readonly LorePaar[]): (a: string, b: string) => PassungGeschichte | null {
  const schluessel = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const karte = new Map(paare.map((p) => [schluessel(p.a, p.b), p] as const));
  return (a, b) => {
    const p = karte.get(schluessel(a, b));
    if (!p) return null;
    return p.a === a ? { aZuB: p.aZuB, bZuA: p.bZuA, anlass: p.anlass } : { aZuB: p.bZuA, bZuA: p.aZuB, anlass: p.anlass };
  };
}
