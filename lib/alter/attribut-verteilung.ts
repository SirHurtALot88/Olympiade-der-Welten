/**
 * ATTRIBUT-VERTEILUNG (29.12., Stempel `seasonState.attributVerteilung`, Doku `docs/regeln/attribut-verteilung.md`). NUR NEUE SPIELE.
 *
 * Chris, 29.12.: „dass auf jedem Attributpunkt genau oder ungefähr 30 Spieler [sind]“ und zur Persönlichkeit „streck mal um 20%“, Hitzköpfe bleiben
 * selten. Rein: Spieler rein, Spieler raus. Gemessen wird an der GANZEN Welt, mit der das Spiel startet (Spielerliste plus freigeschaltete Figuren).
 *
 *  1. Jedes der zwölf Attribute wird rangtreu auf 1 bis 100 verteilt, je Punkt gleich viele Spieler. Von Chris selbst eingestellte Werte bleiben
 *     stehen und belegen ihren Platz.
 *  2. Disziplinen, Gesamtwert, Klasse, Marktwert und Gehalt ziehen als UNTERSCHIED neu minus alt mit (die eingelesenen Zahlen folgen den Formeln
 *     nicht genau, wie in `lib/werkstatt/bestand-anwenden.ts`).
 *  3. Persönlichkeit: am Spieler festgelegte Zahlen (aus Geschichten oder von Chris) bleiben. Alle gerechneten: aus den ALTEN Attributen gerechnet, dann von der Mitte weg gestreckt; so verschiebt die neue Attributverteilung sie nicht
 *     ein zweites Mal. Die Differenz zur Rechnung aus den neuen Attributen steht als `Player.persoenlichkeitVersatz` am Spieler.
 */
import type { Player } from "@/lib/data/olyDataTypes";
import { getTransfermarktTierFromPoints } from "@/lib/market/transfermarkt-sheet-stats";
import {
  berechnePersoenlichkeitsWerte,
  PERSOENLICHKEITS_WERTE,
  streckePersoenlichkeit,
  type PersoenlichkeitsFestlegung,
} from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { buildCoreStatsFromDisciplineRatings, buildLeagueDisciplineRatingsForPlayers } from "@/lib/player-formulas/discipline-rating-engine";
import { calculateImportedPlayerEconomy } from "@/lib/player-formulas/imported-player-economy";
import { computeLeagueMarketValueMapFromPlayers } from "@/lib/player-formulas/league-market-value-snapshot";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import { WERKSTATT_ATTRIBUTE, type WerkstattWerte } from "@/lib/werkstatt/typen";

type Attribute = WerkstattWerte["attributes"];
type AttributName = (typeof WERKSTATT_ATTRIBUTE)[number];

/** Was Chris selbst eingestellt hat und darum stehen bleibt, je Spieler-Kennung. */
export type Festgehalten = ReadonlyMap<string, { attribute: ReadonlySet<string>; persoenlichkeit: ReadonlySet<string> }>;

export const ATTRIBUT_PUNKTE = 100;
const runde = (x: number) => Number(x.toFixed(2));
const klemme = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

function attributeVon(p: Player): Attribute | null {
  const s = p.attributeSheetStats as unknown as Attribute | null | undefined;
  return s && WERKSTATT_ATTRIBUTE.every((a) => Number.isFinite(s[a])) ? s : null;
}

/** Fester Streuwert je Kennung: Gleichstände sollen weder nach Alphabet noch nach Listenplatz aufgelöst werden. */
function streuung(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Neue Werte eines Attributs: gleich viele Spieler auf jedem Punkt, Reihenfolge wie bisher (Gleichstand: der im Schnitt bessere Spieler vorn).
 * Festgehaltene behalten ihren Wert und belegen dort einen Platz.
 */
function verteile(spieler: Array<{ id: string; wert: number; schnitt: number; fest: boolean }>): Map<string, number> {
  const n = spieler.length;
  const belegt = new Array<number>(ATTRIBUT_PUNKTE + 1).fill(0);
  for (const s of spieler) if (s.fest) belegt[klemme(Math.round(s.wert), 1, ATTRIBUT_PUNKTE)]! += 1;
  const plaetze: number[] = [];
  for (let punkt = 1; punkt <= ATTRIBUT_PUNKTE; punkt += 1) {
    const soll = Math.round((n * punkt) / ATTRIBUT_PUNKTE) - Math.round((n * (punkt - 1)) / ATTRIBUT_PUNKTE);
    for (let i = belegt[punkt]!; i < soll; i += 1) plaetze.push(punkt);
  }
  const frei = spieler.filter((s) => !s.fest).sort((a, b) => a.wert - b.wert || a.schnitt - b.schnitt || streuung(a.id) - streuung(b.id) || a.id.localeCompare(b.id));
  // Stehen an einem Punkt mehr Festgehaltene als Plätze, gibt es mehr Plätze als Freie: gleichmäßig auslassen.
  const aus = new Map<string, number>();
  frei.forEach((s, i) => aus.set(s.id, plaetze[Math.floor(((i + 0.5) * plaetze.length) / frei.length)]!));
  for (const s of spieler) if (s.fest) aus.set(s.id, s.wert);
  return aus;
}

function neueAttribute(welt: readonly Player[], fest: Festgehalten): Map<string, Attribute> {
  const mit = welt.flatMap((p) => {
    const a = attributeVon(p);
    return a ? [{ id: p.id, a, schnitt: WERKSTATT_ATTRIBUTE.reduce((s, k) => s + a[k], 0) / WERKSTATT_ATTRIBUTE.length }] : [];
  });
  const aus = new Map<string, Attribute>(mit.map((s) => [s.id, { ...s.a }]));
  for (const k of WERKSTATT_ATTRIBUTE) {
    const werte = verteile(mit.map((s) => ({ id: s.id, wert: s.a[k], schnitt: s.schnitt, fest: fest.get(s.id)?.attribute.has(k) ?? false })));
    for (const [id, w] of werte) aus.get(id)![k as AttributName] = w;
  }
  return aus;
}

function mitPersoenlichkeit(alt: Player, neu: Player, fest: ReadonlySet<string> | undefined): Player {
  const vorher = berechnePersoenlichkeitsWerte(alt);
  const roh = berechnePersoenlichkeitsWerte({ ...neu, persoenlichkeit: undefined, persoenlichkeitVersatz: undefined, praegung: undefined });
  const versatz: PersoenlichkeitsFestlegung = {};
  const festlegung: PersoenlichkeitsFestlegung = { ...(alt.persoenlichkeit ?? {}) };
  for (const k of PERSOENLICHKEITS_WERTE) {
    if (festlegung[k] === undefined && !fest?.has(k)) versatz[k] = streckePersoenlichkeit(k, vorher[k]) - roh[k];
    else if (festlegung[k] === undefined) versatz[k] = vorher[k] - roh[k];
  }
  return {
    ...neu,
    ...(Object.keys(festlegung).length ? { persoenlichkeit: festlegung } : {}),
    persoenlichkeitVersatz: versatz,
  };
}

/** Verteilt die ganze Welt neu. Spieler ohne die zwölf Attribute bleiben dieselben Objekte. */
export function verteileWelt(welt: readonly Player[], fest: Festgehalten = new Map()): Player[] {
  const attribute = neueAttribute(welt, fest);
  const alteRatings = buildLeagueDisciplineRatingsForPlayers([...welt], "alt");
  const mitAttributen = welt.map((p) => (attribute.has(p.id) ? { ...p, attributeSheetStats: { ...p.attributeSheetStats!, ...attribute.get(p.id)! } } : p));
  const neueRatings = buildLeagueDisciplineRatingsForPlayers(mitAttributen, "alt");

  const gewertet = mitAttributen.map((p, i) => {
    const alt = welt[i]!;
    const a = attribute.get(p.id);
    if (!a) return alt;
    const vorher = alteRatings.get(p.id) ?? {};
    const nachher = neueRatings.get(p.id) ?? {};
    const disciplineRatings = Object.fromEntries(
      Object.entries(alt.disciplineRatings ?? {}).map(([id, w]) => [id, runde(klemme(w + (nachher[id] ?? 0) - (vorher[id] ?? 0), 0, 100))]),
    );
    const werte = Object.values(disciplineRatings);
    const delta = werte.length ? (werte.reduce((s, x) => s + x, 0) - Object.values(alt.disciplineRatings).reduce((s, x) => s + x, 0)) / werte.length : 0;
    const kernAlt = buildCoreStatsFromDisciplineRatings(alt.disciplineRatings, alt.coreStats);
    const kernNeu = buildCoreStatsFromDisciplineRatings(disciplineRatings, alt.coreStats);
    const coreStats = { ...alt.coreStats };
    for (const k of Object.keys(coreStats) as Array<keyof typeof coreStats>) coreStats[k] = runde((coreStats[k] ?? 0) + (kernNeu[k] ?? 0) - (kernAlt[k] ?? 0));
    return mitPersoenlichkeit(
      alt,
      {
        ...p,
        disciplineRatings,
        coreStats,
        rating: runde(alt.rating + delta),
        ...(typeof alt.potential === "number" ? { potential: runde(alt.potential + delta) } : {}),
        // Viele Spieler der Liste tragen eine andere Klasse, als ihre Werte ergeben; die bleibt. Nur eine aus den Werten folgende zieht mit.
        className: klasseAusWerten({ attributes: attributeVon(alt)! }, alt.className) === alt.className ? klasseAusWerten({ attributes: a }, alt.className) : alt.className,
        attributeSheetRatings: {
          ...alt.attributeSheetRatings!,
          ...Object.fromEntries(WERKSTATT_ATTRIBUTE.map((k) => [`${k}Rating`, getTransfermarktTierFromPoints(a[k])])),
        },
      },
      fest.get(p.id)?.persoenlichkeit,
    );
  });

  // Marktwert und Gehalt: Verhältnis neu zu alt auf die gespeicherten Zahlen.
  const altWelt = [...welt];
  const mwAlt = computeLeagueMarketValueMapFromPlayers(altWelt);
  const mwNeu = computeLeagueMarketValueMapFromPlayers(gewertet);
  return gewertet.map((p, i) => {
    const alt = welt[i]!;
    if (!attribute.has(p.id)) return p;
    const w0 = calculateImportedPlayerEconomy(alt, altWelt, mwAlt);
    const w1 = calculateImportedPlayerEconomy(p, gewertet, mwNeu);
    if (!w0 || !w1 || w0.marketValue <= 0) return p;
    const mal = (x: number, a: number, b: number) => (a > 0 ? runde((x * b) / a) : x);
    const marktwert = mal(alt.marketValue, w0.marketValue, w1.marketValue);
    const gehalt = mal(alt.salaryDemand, w0.salaryDemand, w1.salaryDemand);
    return {
      ...p,
      marketValue: marktwert,
      displayMarketValue: mal(alt.displayMarketValue ?? alt.marketValue, w0.marketValue, w1.marketValue),
      salaryDemand: gehalt,
      displaySalary: mal(alt.displaySalary ?? alt.salaryDemand, w0.salaryDemand, w1.salaryDemand),
      cost: alt.cost === alt.marketValue ? marktwert : alt.cost,
      upkeepBase: alt.upkeepBase === alt.salaryDemand ? gehalt : alt.upkeepBase,
    };
  });
}
