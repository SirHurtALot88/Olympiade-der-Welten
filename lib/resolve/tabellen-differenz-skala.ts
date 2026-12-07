/**
 * TABELLEN-DIFFERENZ (07.12., docs/design/tabellen-differenz-07-12.md): EINE Differenz je Begegnung, die sich ueber
 * alle zwanzig Disziplinen anfuehlt wie Tore im Fussball.
 *
 * Chris 07.12., woertlich: „das shooutout skaliert noch nicht zb für die tabelle - das ergebnis ist korrekt aber hier
 * soll ja dann stehen wie sehr das in die tabelle einfließt +56 wie bei M-S kann man ja sonst gar nicht ins verhältnis
 * setzen! -> gilt natürlich auch für alle disziplinen darfst nur nicht aus nem sieg mit >50 Punkten was ultra krass ist
 * dann ein 5:3 machen sondern das ist wirklcih ne sehr hohe klatsche! und die +22 von den peaches sind dann sicher kein
 * 9:8 sondern auch schon ein relativ eindeutiges ergebnis! da braucht man etwas feingefühl und ich habe nicht genug
 * messwerte übver die seasons um zu wissen welche differenz ist super hoch und ein 10:0 und was ist ein 3:2 etc.“
 *
 * WAS ES IST: die gebuchte Spalte `verhaeltnis` einer Duell- bzw. Pod-Zeile, unter der Regel `tabellenDifferenz`
 * "neu" mit dieser Abbildung gerechnet (lib/resolve/ergebnis-skala-anwenden.ts). Dieselbe Zahl sortiert die
 * Saisontabelle (Punkteverhaeltnis, lib/standings/standings-verhaeltnis.ts) und die Spieltagswertung -- gezeigt =
 * gebucht. Unter "alt" bleibt `verhaeltnis` der ganzzahlige Abstand D der Ergebnisskala E1 (lib/resolve/ergebnis-skala.ts).
 *
 * ABBILDUNG: dieselbe Marge, die E1 liest (`margeFuerAnker`: nativer Abstand, relativer Abstand oder Leistungsabstand
 * je Disziplin), wird in die GEMESSENE Verteilung der Siegmargen ihrer Disziplin, ihres Formats und ihrer Kadergroesse
 * gelegt (Lage u, `data/generated/tabellen-differenz-skala.json`, gezogen mit scripts/miss-tabellen-differenz.ts aus
 * echten Spieltagen), dann fuer alle Disziplinen gleich auf die Skala:
 *
 *   u = 0 -> 0,5   Median -> 1,5   p75 -> 2,5   p90 -> 4   p97 -> 6   p99 -> 8   darueber weiter steigend, Deckel 10
 *
 * dazwischen linear, auf eine Nachkommastelle gerundet. Ein Sieg ist mindestens 0,1, ein Remis 0, der Verlierer
 * bekommt dieselbe Zahl mit Minus. Ueber dem obersten Knoten steigt die Zahl mit der Steigung zwischen den zwei
 * obersten Knoten weiter, bis 10.
 *
 * VIERERGRUPPEN: „drei virtuelle Duelle“. Jedes Team-Paar eines Pods hat einen rohen Abstand (Summe der Luecken
 * zwischen den beiden Plaetzen); er wird ueber die gemessene Verteilung der Paar-Abstaende dieser Disziplin auf
 * dieselbe Kurve gelegt, mit Vorzeichen (besser = plus). Die Tabellen-Differenz eines Teams ist das Mittel seiner
 * drei Paare. Summe je Pod 0 (bis auf Rundung), ein besserer Platz hat nie die kleinere Zahl.
 *
 * Fehlt fuer eine Variante eine eigene Messung, liest die Abbildung die Knoten der Ergebnisskala E1 (dieselbe
 * Marge, Lagen 0,025..0,975) mit derselben Kurve; fuer einen Pod ohne Paar-Messung bleibt der E1-Wert.
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import skalaJson from "@/data/generated/tabellen-differenz-skala.json";
import { ERGEBNIS_LAGEN, ergebnisSkalaAnker, type PodAnkerVariante } from "@/lib/resolve/ergebnis-skala";

export const TABELLEN_DIFFERENZ_MAX = 10;

/** Die Kurve Lage -> Tabellen-Differenz, fuer alle Disziplinen gleich (Chris' Gefuehl: 3:2 knapp, 10:0 extrem). */
export const TABELLEN_DIFFERENZ_KURVE: ReadonlyArray<readonly [number, number]> = [
  [0, 0.5],
  [0.5, 1.5],
  [0.75, 2.5],
  [0.9, 4],
  [0.97, 6],
  [0.99, 8],
];

/** Mindestzahl gemessener Siege, ab der eine Feldgroesse eigene Knoten bekommt (sonst die ganze Variante). */
export const TABELLEN_DIFFERENZ_MIN_N = 60;

type KnotenRoh = { knoten?: number[]; n?: number };
type VarianteRoh = KnotenRoh & { feldgroessen?: Record<string, KnotenRoh> };
type SkalaJson = {
  lagen?: number[];
  disziplinen?: Record<string, { duell?: Record<string, VarianteRoh>; pod?: Record<string, VarianteRoh> }>;
};

const SKALA = skalaJson as unknown as SkalaJson;
export const TABELLEN_DIFFERENZ_LAGEN: readonly number[] = SKALA.lagen ?? [];

export type TabellenDifferenzKnoten = {
  knoten: readonly number[];
  lagen: readonly number[];
  /** "messung" = eigene Messung (tabellen-differenz-skala.json), "e1" = Rueckfall auf die E1-Knoten. */
  quelle: "messung" | "e1";
};

function gueltig(knoten: readonly number[] | undefined, lagen: readonly number[]): knoten is number[] {
  if (!knoten || knoten.length !== lagen.length || knoten.length === 0) return false;
  for (let i = 0; i < knoten.length; i += 1) {
    if (typeof knoten[i] !== "number" || !Number.isFinite(knoten[i]!)) return false;
    if (i > 0 && knoten[i]! < knoten[i - 1]!) return false;
  }
  return true;
}

/**
 * Die Knoten fuer (Disziplin, Format, Variante, Feldgroesse): exakte Feldgroesse mit genug Messungen, sonst die
 * ganze Variante; ohne eigene Messung (nur Duelle) die E1-Knoten derselben Variante.
 */
export function tabellenDifferenzKnoten(
  disciplineId: string,
  format: "duell" | "pod",
  variante: PodAnkerVariante | null | undefined,
  playerCount: number | null | undefined,
): TabellenDifferenzKnoten | null {
  const v = SKALA.disziplinen?.[disciplineId]?.[format]?.[variante ?? "standard"];
  const lagen = TABELLEN_DIFFERENZ_LAGEN;
  if (v) {
    if (typeof playerCount === "number" && Number.isFinite(playerCount)) {
      const fg = v.feldgroessen?.[String(Math.round(playerCount))];
      if (fg && (fg.n ?? 0) >= TABELLEN_DIFFERENZ_MIN_N && gueltig(fg.knoten, lagen)) return { knoten: fg.knoten, lagen, quelle: "messung" };
    }
    if (gueltig(v.knoten, lagen)) return { knoten: v.knoten, lagen, quelle: "messung" };
  }
  if (format === "pod") return null;
  const e1 = ergebnisSkalaAnker(disciplineId, "duell", playerCount, variante ?? "standard");
  return e1 ? { knoten: e1.knoten, lagen: ERGEBNIS_LAGEN, quelle: "e1" } : null;
}

/** Kurve an der Lage u (0..1), linear zwischen den Stuetzstellen. */
export function differenzAusLage(u: number): number {
  const k = TABELLEN_DIFFERENZ_KURVE;
  if (!(u > 0)) return k[0]![1];
  for (let i = 1; i < k.length; i += 1) {
    const [u1, d1] = k[i]!;
    if (u <= u1) {
      const [u0, d0] = k[i - 1]!;
      return d0 + ((d1 - d0) * (u - u0)) / (u1 - u0);
    }
  }
  // Ueber der obersten Stuetzstelle (nur bei Lagen > 0,99): mit der letzten Steigung weiter.
  const [ua, da] = k[k.length - 2]!;
  const [ub, db] = k[k.length - 1]!;
  return Math.min(TABELLEN_DIFFERENZ_MAX, db + ((db - da) * (u - ub)) / (ub - ua));
}

const runde1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Betrag der Tabellen-Differenz einer Siegmarge (> 0). Lage wie in E1: zwischen zwei Knoten linear, auf einer Stufe
 * (ganzzahlige Margen belegen mehrere Knoten) die Mitte der Stufe, unter dem ersten Knoten linear ab Marge 0. Ueber
 * dem obersten Knoten mit der Steigung der zwei obersten verschiedenen Knoten weiter (in Margen gemessen), Deckel 10.
 */
export function betragAusMarge(marge: number, k: TabellenDifferenzKnoten): number {
  const { knoten, lagen } = k;
  const n = knoten.length;
  if (!Number.isFinite(marge) || marge <= 0) return differenzAusLage(0);
  const erster = knoten[0]!;
  if (marge < erster) return differenzAusLage(erster > 0 ? (lagen[0]! * marge) / erster : 0);
  const letzter = knoten[n - 1]!;
  if (marge > letzter) {
    const dOben = differenzAusLage(lagen[n - 1]!);
    // Steigung je Marge-Einheit zwischen dem obersten und dem naechsten kleineren Knoten.
    let i = n - 2;
    while (i >= 0 && knoten[i]! >= letzter) i -= 1;
    const steigung = i >= 0 ? (dOben - differenzAusLage(lagen[i]!)) / (letzter - knoten[i]!) : 0;
    return Math.min(TABELLEN_DIFFERENZ_MAX, dOben + steigung * (marge - letzter));
  }
  let von = -1;
  let bis = -1;
  for (let i = 0; i < n; i += 1) {
    if (knoten[i] === marge) {
      if (von < 0) von = i;
      bis = i;
    }
  }
  if (von >= 0) return differenzAusLage((lagen[von]! + lagen[bis]!) / 2);
  for (let i = 1; i < n; i += 1) {
    if (marge < knoten[i]!) {
      const a = knoten[i - 1]!;
      const b = knoten[i]!;
      return differenzAusLage(lagen[i - 1]! + ((lagen[i]! - lagen[i - 1]!) * (marge - a)) / (b - a));
    }
  }
  return differenzAusLage(lagen[n - 1]!);
}

/**
 * Tabellen-Differenz eines Duells aus Sicht EINES Teams: `outcome` aus der gebuchten Wertung (ein Tiebreak-Sieg bei
 * gleichem Seitenstand ist ein Sieg), `marge` in der Groesse, die die Knoten beschreiben (s. `margeFuerAnker`).
 * Sieg >= 0,1, Remis 0, Niederlage = minus derselbe Betrag. `null`, wenn keine Knoten vorliegen.
 */
export function tabellenDifferenzDuell(input: {
  disciplineId: string;
  playerCount: number | null | undefined;
  variante?: PodAnkerVariante | null;
  outcome: "win" | "draw" | "loss";
  marge: number;
}): number | null {
  if (input.outcome === "draw") return 0;
  const k = tabellenDifferenzKnoten(input.disciplineId, "duell", input.variante, input.playerCount);
  if (!k) return null;
  const betrag = Math.max(0.1, Math.min(TABELLEN_DIFFERENZ_MAX, runde1(betragAusMarge(input.marge, k))));
  return input.outcome === "win" ? betrag : -betrag;
}

/**
 * Tabellen-Differenz je Pod-Team. `luecken` in Platz-Reihenfolge: roher Abstand jedes Teams zum naechstbesseren
 * Platz (Platz 1: 0). Ergebnis in derselben Reihenfolge, je Team das Mittel seiner Paar-Differenzen. `null` ohne
 * gemessene Paar-Knoten.
 */
export function tabellenDifferenzPod(input: {
  disciplineId: string;
  playerCount: number | null | undefined;
  variante?: PodAnkerVariante | null;
  luecken: readonly number[];
}): number[] | null {
  const n = input.luecken.length;
  if (n < 2) return input.luecken.map(() => 0);
  const k = tabellenDifferenzKnoten(input.disciplineId, "pod", input.variante, input.playerCount);
  if (!k) return null;
  // Position auf der rohen Leiter: Platz 1 bei 0, jeder weitere um seine Luecke tiefer.
  const pos: number[] = [];
  let summe = 0;
  for (let i = 0; i < n; i += 1) {
    summe += i === 0 ? 0 : Math.max(0, input.luecken[i] ?? 0);
    pos.push(summe);
  }
  return pos.map((pi, i) => {
    let s = 0;
    for (let j = 0; j < n; j += 1) {
      if (j === i) continue;
      const abstand = Math.abs(pos[j]! - pi);
      if (abstand <= 0) continue;
      const d = Math.min(TABELLEN_DIFFERENZ_MAX, betragAusMarge(abstand, k));
      s += j > i ? d : -d;
    }
    return runde1(s / (n - 1));
  });
}

/** Paar-Abstaende eines Pods aus seinen Luecken (fuer die Messung): alle i < j, Summe der Luecken dazwischen. */
export function podPaarAbstaende(luecken: readonly number[]): number[] {
  const aus: number[] = [];
  for (let i = 0; i < luecken.length; i += 1) {
    let s = 0;
    for (let j = i + 1; j < luecken.length; j += 1) {
      s += Math.max(0, luecken[j] ?? 0);
      aus.push(s);
    }
  }
  return aus;
}
