/**
 * Eine Werkstatt-Änderung auf einen Spieler der Spielerliste legen. Ohne Änderung bleibt er Zahl für Zahl, wie er ist;
 * geänderte Werte wirken als UNTERSCHIED: Disziplinen, Gesamtwert und Talentdach verschieben sich um das, was die
 * Spielformel zwischen alten und neuen Werten ausmacht (die eingelesenen Zahlen folgen der Formel nicht genau).
 * Marktwert und Gehalt werden nur für diesen Spieler neu gerechnet, und nur wenn Werte oder Eigenschaften sich ändern.
 * NUR SERVER.
 */
import type { Player } from "@/lib/data/olyDataTypes";
import { enrichPlayerDerivedStats } from "@/lib/data/playerStatsAdapter";
import { getTransfermarktTierFromPoints } from "@/lib/market/transfermarkt-sheet-stats";
import { buildCoreStatsFromDisciplineRatings, buildLeagueDisciplineRatingsForOverride } from "@/lib/player-formulas/discipline-rating-engine";
import { calculateImportedPlayerEconomy } from "@/lib/player-formulas/imported-player-economy";
import { computeLeagueMarketValueMapFromPlayers } from "@/lib/player-formulas/league-market-value-snapshot";
import type { WerkstattAenderungen } from "@/lib/werkstatt/ablage";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import { werkstattBestand } from "@/lib/werkstatt/listen";
import { bestandsKontext } from "@/lib/werkstatt/rechnung";
import { WERKSTATT_ATTRIBUTE, type WerkstattWerte } from "@/lib/werkstatt/typen";

const runde = (x: number) => Number(x.toFixed(2));
const schnitt = (r: Record<string, number>) => {
  const w = Object.values(r);
  return w.length ? w.reduce((s, x) => s + x, 0) / w.length : 0;
};

function mitNeuenWerten(p: Player, neu: WerkstattWerte["attributes"]): Player {
  const alt = p.attributeSheetStats as unknown as WerkstattWerte["attributes"];
  const kontext = bestandsKontext();
  const vorher = buildLeagueDisciplineRatingsForOverride(kontext, p.id, { ...alt }) ?? {};
  const nachher = buildLeagueDisciplineRatingsForOverride(kontext, p.id, { ...neu }) ?? {};
  const disciplineRatings = Object.fromEntries(
    Object.entries(p.disciplineRatings).map(([id, wert]) => [id, runde(Math.min(100, Math.max(0, wert + (nachher[id] ?? 0) - (vorher[id] ?? 0))))]),
  );
  const delta = schnitt(disciplineRatings) - schnitt(p.disciplineRatings);
  const kernAlt = buildCoreStatsFromDisciplineRatings(p.disciplineRatings, p.coreStats);
  const kernNeu = buildCoreStatsFromDisciplineRatings(disciplineRatings, p.coreStats);
  const coreStats = { ...p.coreStats };
  for (const k of Object.keys(coreStats) as Array<keyof typeof coreStats>) coreStats[k] = runde((coreStats[k] ?? 0) + (kernNeu[k] ?? 0) - (kernAlt[k] ?? 0));
  return {
    ...p,
    disciplineRatings,
    coreStats,
    rating: runde(p.rating + delta),
    ...(typeof p.potential === "number" ? { potential: runde(p.potential + delta) } : {}),
    className: klasseAusWerten({ attributes: neu }, p.className),
    attributeSheetStats: { ...p.attributeSheetStats!, ...neu },
    attributeSheetRatings: {
      ...p.attributeSheetRatings!,
      ...Object.fromEntries(WERKSTATT_ATTRIBUTE.filter((a) => neu[a] !== alt[a]).map((a) => [`${a}Rating`, getTransfermarktTierFromPoints(neu[a])])),
    },
  };
}

export function spielerMitAenderungen(p: Player, a: WerkstattAenderungen): Player {
  let s: Player = {
    ...p,
    ...(a.race !== undefined ? { race: a.race } : {}),
    ...(a.alignment !== undefined ? { alignment: a.alignment } : {}),
    ...(a.gender !== undefined ? { gender: a.gender } : {}),
    ...(a.subclasses ? { subclasses: [...a.subclasses] } : {}),
    ...(a.traitsPositive ? { traitsPositive: [...a.traitsPositive] } : {}),
    ...(a.traitsNegative ? { traitsNegative: [...a.traitsNegative] } : {}),
  };
  if (a.attributes && p.attributeSheetStats) {
    const alt = p.attributeSheetStats as unknown as WerkstattWerte["attributes"];
    const neu = Object.fromEntries(WERKSTATT_ATTRIBUTE.map((k) => [k, a.attributes![k] ?? alt[k]])) as WerkstattWerte["attributes"];
    s = mitNeuenWerten(s, neu);
  }
  if (a.height !== undefined) {
    s = { ...s, groesse: a.height, attributeSheetStats: { ...s.attributeSheetStats!, height: a.height, heightIsEstimate: false } };
  }
  if (a.persoenlichkeit) s = { ...s, persoenlichkeit: Object.keys(a.persoenlichkeit).length ? { ...a.persoenlichkeit } : undefined };
  if (a.kurztext || a.kurzzeile) {
    s = {
      ...s,
      lore: { ...(a.kurztext ? { text: a.kurztext } : {}), ...(a.kurzzeile ? { kurz: a.kurzzeile } : {}) },
      ...(a.kurztext ? { flavorDe: a.kurztext } : {}),
    };
  }
  if (a.attributes || a.traitsPositive || a.traitsNegative) {
    const bestand = werkstattBestand();
    const marktwerte = computeLeagueMarketValueMapFromPlayers(bestand.map((x) => (x.id === s.id ? s : x)));
    const w = calculateImportedPlayerEconomy(s, bestand, marktwerte);
    if (w) s = { ...s, ...w, cost: w.marketValue, upkeepBase: w.salaryDemand };
  }
  return enrichPlayerDerivedStats(s);
}
