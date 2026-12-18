/**
 * POOL-ZUSAMMENSTELLER (Baustein B4, docs/design/bauplan-disziplinen-15-12.md; Karteiblatt-Regeln aus
 * docs/design/takeshi-hindernis-pool-15-12.md Abschnitt 5 und docs/design/ispy-raetsel-pool-15-12.md).
 *
 * Aus einem Pool (Eintraege mit id, familie, Spanne, Tags) wird je Spiel per SAAT eine Zusammenstellung gezogen:
 * Anzahl von..bis, nie gleiche Familie unmittelbar nebeneinander, Spannensumme im Korridor, optional Familien-Deckel,
 * Pflicht-Tags, Spanne des ersten und letzten Eintrags. Dazu ein BUDGET-PRUEFER als Hook: der Aufrufer reicht
 * `budgetPruefer(auswahl) -> { abweichungPp }` (Pp-Abweichung des Profils gegen die Matrix, Budget-Methode der Abnahme);
 * liegt sie ueber der Schranke (Standard 25 Pp, Optimum unter 15), wird mit der naechsten Saat-Ableitung neu gezogen.
 *
 * REIN UND DETERMINISTISCH: kein `Math.random`, kein `process.env`, kein Zustand. Gleiche Saat + gleicher Pool + gleiche
 * Regeln ergibt dieselbe Auswahl (beide Teams sehen dasselbe, Host und Headless-Lauf zaehlen dasselbe). Die Reihenfolge der
 * Pool-Eintraege im Aufruf ist egal (intern nach id sortiert). Dieser Baustein ist NICHT angeschlossen: keine Wertungsaenderung,
 * kein Stempel, der Fingerabdruck der Wertung bewegt sich nicht. Eine Disziplin dockt spaeter mit eigenem Stempel (`poolRegel`)
 * und eigener Saat (Spiel + Disziplin, wie `buildArenaMatchSeed`) an; die Eignungsmatrix wird nie angefasst, das Budget
 * liest sie nur ueber den Pruefer des Aufrufers.
 */
import { seedZuZahl } from "@/lib/battle/arena-seed";

export const POOL_SCHRANKE_PP_STANDARD = 25;
export const POOL_OPTIMUM_PP_STANDARD = 15;
export const POOL_MAX_VERSUCHE_STANDARD = 60;
/** Obergrenze der Rueckverfolgungs-Schritte je Anzahl und Versuch (haelt den Aufruf beschraenkt, auch bei unerfuellbaren Regeln). */
const KNOTEN_BUDGET_JE_ANZAHL = 4000;

export interface PoolEintrag {
  id: string;
  familie: string;
  /** Spanne bzw. Schwierigkeit in der Einheit des Aufrufers (Takeshi: Sekunden). Endlich und nicht negativ. */
  spanne: number;
  tags?: readonly string[];
}

export interface PoolRegeln {
  min: number;
  max: number;
  familieNichtNebeneinander: boolean;
  spanneMin: number;
  spanneMax: number;
  maxProFamilie?: number;
  minProFamilie?: number;
  /** Mindestanzahl je Tag, z. B. `{ kopf: 1, leute: 1 }`. */
  pflichtTags?: Readonly<Record<string, number>>;
  /** Spanne des ersten Eintrags hoechstens (Takeshi: Aufwaermen). */
  ersterMaxSpanne?: number;
  /** Spanne des letzten Eintrags mindestens (Takeshi: offenes Ende). */
  letzterMinSpanne?: number;
}

export interface BudgetErgebnis {
  abweichungPp: number;
}

export type BudgetPruefer<E extends PoolEintrag = PoolEintrag> = (auswahl: readonly E[]) => BudgetErgebnis;

export interface ZiehePoolEingabe<E extends PoolEintrag = PoolEintrag> {
  pool: readonly E[];
  saat: string | number;
  regeln: PoolRegeln;
  budgetPruefer?: BudgetPruefer<E>;
  /** Standard 60. */
  maxVersuche?: number;
  /** Pflichtschranke in Pp, Standard 25. */
  schrankePp?: number;
  /** Optimum in Pp, Standard 15 (nur fuer `optimumErreicht`). */
  optimumPp?: number;
}

export interface ZiehePoolErgebnis<E extends PoolEintrag = PoolEintrag> {
  /** In Reihenfolge der Strecke bzw. Folge; leer, wenn die Regeln mit diesem Pool nicht erfuellbar waren (`regelnErfuellt:false`). */
  auswahl: E[];
  versuche: number;
  spanneSumme: number;
  /** Ohne Pruefer: true, sobald die Regeln stehen. Mit Pruefer: Abweichung <= Schranke. */
  schrankeGehalten: boolean;
  abweichungPp?: number;
  optimumErreicht?: boolean;
  /** false: kein einziger Versuch fand eine regelkonforme Zusammenstellung. */
  regelnErfuellt: boolean;
  protokoll: string[];
}

/** Kleiner, fester Zufallsstrom (mulberry32) aus der Saat; identisch auf Server und Client. */
function zufallsstrom(zahl: number): () => number {
  let a = zahl >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mische<T>(liste: readonly T[], zufall: () => number): T[] {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i -= 1) {
    const j = Math.floor(zufall() * (i + 1));
    const tmp = kopie[i] as T;
    kopie[i] = kopie[j] as T;
    kopie[j] = tmp;
  }
  return kopie;
}

/** Saat-Ableitung je Versuch: Versuch 0 nutzt die Saat selbst als Wurzel, jeder weitere haengt `#v<n>` an. */
export function poolVersuchSaat(saat: string | number, versuch: number): number {
  return seedZuZahl(`${String(saat)}#v${versuch}`);
}

function pruefeEingabe(pool: readonly PoolEintrag[], regeln: PoolRegeln): void {
  const ids = new Set<string>();
  for (const e of pool) {
    if (!e.id || !e.familie) throw new Error("pool-zusammensteller: Eintrag ohne id oder familie");
    if (ids.has(e.id)) throw new Error(`pool-zusammensteller: doppelte id ${e.id}`);
    ids.add(e.id);
    if (!Number.isFinite(e.spanne) || e.spanne < 0) throw new Error(`pool-zusammensteller: ungueltige Spanne bei ${e.id}`);
  }
  if (!Number.isInteger(regeln.min) || !Number.isInteger(regeln.max) || regeln.min < 1 || regeln.max < regeln.min) {
    throw new Error("pool-zusammensteller: min/max ungueltig");
  }
  if (!(regeln.spanneMax >= regeln.spanneMin)) throw new Error("pool-zusammensteller: spanneMin/spanneMax ungueltig");
}

function tagZaehler(auswahl: readonly PoolEintrag[]): Map<string, number> {
  const z = new Map<string, number>();
  for (const e of auswahl) for (const t of new Set(e.tags ?? [])) z.set(t, (z.get(t) ?? 0) + 1);
  return z;
}

function blattOk(auswahl: readonly PoolEintrag[], regeln: PoolRegeln, summe: number): boolean {
  if (summe < regeln.spanneMin || summe > regeln.spanneMax) return false;
  if (regeln.pflichtTags) {
    const z = tagZaehler(auswahl);
    for (const [tag, anzahl] of Object.entries(regeln.pflichtTags)) if ((z.get(tag) ?? 0) < anzahl) return false;
  }
  return true;
}

/**
 * Eine Folge der Laenge `n` per Rueckverfolgung in zufaelliger Reihenfolge. Beschraenkt durch das Knoten-Budget.
 * `alleFamilien` sind die Familien des GANZEN Pools (fuer `minProFamilie`).
 */
function ziehFolge<E extends PoolEintrag>(
  poolSortiert: readonly E[],
  n: number,
  regeln: PoolRegeln,
  zufall: () => number,
  alleFamilien: readonly string[],
): E[] | null {
  const minSp = Math.min(...poolSortiert.map((e) => e.spanne));
  const maxSp = Math.max(...poolSortiert.map((e) => e.spanne));
  const folge: E[] = [];
  const benutzt = new Set<string>();
  const jeFamilie = new Map<string, number>();
  let knoten = 0;

  const rekursion = (summe: number): boolean => {
    const pos = folge.length;
    if (pos === n) {
      if (regeln.minProFamilie !== undefined) {
        for (const f of alleFamilien) if ((jeFamilie.get(f) ?? 0) < regeln.minProFamilie) return false;
      }
      return blattOk(folge, regeln, summe);
    }
    const rest = n - pos;
    const kandidaten = mische(
      poolSortiert.filter((e) => !benutzt.has(e.id)),
      zufall,
    );
    for (const e of kandidaten) {
      if (knoten >= KNOTEN_BUDGET_JE_ANZAHL) return false;
      knoten += 1;
      const vorher = folge[pos - 1];
      if (regeln.familieNichtNebeneinander && vorher && vorher.familie === e.familie) continue;
      if (regeln.maxProFamilie !== undefined && (jeFamilie.get(e.familie) ?? 0) >= regeln.maxProFamilie) continue;
      if (pos === 0 && regeln.ersterMaxSpanne !== undefined && e.spanne > regeln.ersterMaxSpanne) continue;
      if (pos === n - 1 && regeln.letzterMinSpanne !== undefined && e.spanne < regeln.letzterMinSpanne) continue;
      const neu = summe + e.spanne;
      const restOhneDiesen = rest - 1;
      if (neu + restOhneDiesen * minSp > regeln.spanneMax) continue;
      if (neu + restOhneDiesen * maxSp < regeln.spanneMin) continue;
      folge.push(e);
      benutzt.add(e.id);
      jeFamilie.set(e.familie, (jeFamilie.get(e.familie) ?? 0) + 1);
      if (rekursion(neu)) return true;
      folge.pop();
      benutzt.delete(e.id);
      jeFamilie.set(e.familie, (jeFamilie.get(e.familie) ?? 1) - 1);
    }
    return false;
  };

  return rekursion(0) ? [...folge] : null;
}

/** Ein Versuch: Anzahl zufaellig in min..max, bei Misserfolg die uebrigen Anzahlen in zufaelliger Reihenfolge. */
function einVersuch<E extends PoolEintrag>(poolSortiert: readonly E[], regeln: PoolRegeln, saat: number, alleFamilien: readonly string[]): E[] | null {
  const zufall = zufallsstrom(saat);
  const anzahlen: number[] = [];
  for (let n = regeln.min; n <= Math.min(regeln.max, poolSortiert.length); n += 1) anzahlen.push(n);
  for (const n of mische(anzahlen, zufall)) {
    const folge = ziehFolge(poolSortiert, n, regeln, zufall, alleFamilien);
    if (folge) return folge;
  }
  return null;
}

const summe = (liste: readonly PoolEintrag[]): number => liste.reduce((s, e) => s + e.spanne, 0);
const rund = (x: number): string => (Math.round(x * 10) / 10).toString();

export function ziehePool<E extends PoolEintrag>(eingabe: ZiehePoolEingabe<E>): ZiehePoolErgebnis<E> {
  const { pool, saat, regeln, budgetPruefer } = eingabe;
  pruefeEingabe(pool, regeln);
  const maxVersuche = Math.max(1, Math.floor(eingabe.maxVersuche ?? POOL_MAX_VERSUCHE_STANDARD));
  const schranke = eingabe.schrankePp ?? POOL_SCHRANKE_PP_STANDARD;
  const optimum = eingabe.optimumPp ?? POOL_OPTIMUM_PP_STANDARD;
  const poolSortiert = [...pool].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const alleFamilien = [...new Set(poolSortiert.map((e) => e.familie))].sort();
  const protokoll: string[] = [];

  let beste: { auswahl: E[]; abweichung: number } | null = null;
  let versuche = 0;

  for (let v = 0; v < maxVersuche; v += 1) {
    versuche = v + 1;
    const folge = einVersuch(poolSortiert, regeln, poolVersuchSaat(saat, v), alleFamilien);
    if (!folge) {
      protokoll.push(`Versuch ${v + 1}: keine regelkonforme Folge gefunden`);
      continue;
    }
    if (!budgetPruefer) {
      protokoll.push(`Versuch ${v + 1}: ${folge.length} Eintraege, Spanne ${rund(summe(folge))}, ohne Budgetpruefung angenommen`);
      return {
        auswahl: folge,
        versuche,
        spanneSumme: summe(folge),
        schrankeGehalten: true,
        regelnErfuellt: true,
        protokoll,
      };
    }
    const roh = budgetPruefer(folge).abweichungPp;
    const abweichung = Number.isFinite(roh) ? roh : Number.POSITIVE_INFINITY;
    const gehalten = abweichung <= schranke;
    protokoll.push(`Versuch ${v + 1}: ${folge.length} Eintraege, Spanne ${rund(summe(folge))}, Abweichung ${rund(abweichung)} Pp, ${gehalten ? "angenommen" : "verworfen"}`);
    if (!beste || abweichung < beste.abweichung) beste = { auswahl: folge, abweichung };
    if (gehalten) {
      return {
        auswahl: folge,
        versuche,
        spanneSumme: summe(folge),
        schrankeGehalten: true,
        abweichungPp: abweichung,
        optimumErreicht: abweichung < optimum,
        regelnErfuellt: true,
        protokoll,
      };
    }
  }

  if (!beste) {
    return { auswahl: [], versuche, spanneSumme: 0, schrankeGehalten: false, regelnErfuellt: false, protokoll };
  }
  protokoll.push(`Schranke ${schranke} Pp nicht gehalten, beste Auswahl mit ${rund(beste.abweichung)} Pp`);
  return {
    auswahl: beste.auswahl,
    versuche,
    spanneSumme: summe(beste.auswahl),
    schrankeGehalten: false,
    abweichungPp: beste.abweichung,
    optimumErreicht: false,
    regelnErfuellt: true,
    protokoll,
  };
}

/** Textzeilen fuer Doku und Debug: Auswahl in Reihenfolge, Spanne, Budget, Versuchsprotokoll. */
export function karteiblatt<E extends PoolEintrag>(ergebnis: ZiehePoolErgebnis<E>): string[] {
  const zeilen: string[] = [];
  if (!ergebnis.regelnErfuellt) {
    zeilen.push("Pool-Zusammenstellung: KEINE regelkonforme Auswahl gefunden");
  } else {
    zeilen.push(`Pool-Zusammenstellung: ${ergebnis.auswahl.length} Eintraege, Spannensumme ${rund(ergebnis.spanneSumme)}, ${ergebnis.versuche} Versuch(e)`);
    ergebnis.auswahl.forEach((e, i) => {
      const tags = e.tags && e.tags.length > 0 ? ` [${e.tags.join(", ")}]` : "";
      zeilen.push(`  ${i + 1}. ${e.id} (${e.familie}, Spanne ${rund(e.spanne)})${tags}`);
    });
  }
  if (ergebnis.abweichungPp !== undefined) {
    const optimum = ergebnis.optimumErreicht ? ", Optimum erreicht" : "";
    zeilen.push(`Budget: ${rund(ergebnis.abweichungPp)} Pp, Schranke ${ergebnis.schrankeGehalten ? "gehalten" : "NICHT gehalten"}${optimum}`);
  } else {
    zeilen.push("Budget: nicht geprueft");
  }
  for (const p of ergebnis.protokoll) zeilen.push(`  ${p}`);
  return zeilen;
}
