import { officialDisciplineWeightLabels } from "@/lib/player-generator/official-discipline-weights";
import {
  buildLeagueDisciplineRatingsForOverride,
  buildLeagueRankContext,
  type LeagueRankContext,
} from "@/lib/player-formulas/discipline-rating-engine";
import { calculateImportedPlayerEconomy } from "@/lib/player-formulas/imported-player-economy";
import { computeLeagueMarketValueMapFromPlayers } from "@/lib/player-formulas/league-market-value-snapshot";
import { calculateDynamicClassScores } from "@/lib/training/class-progression-config";
import type { Player } from "@/lib/data/olyDataTypes";
import { werkstattBestand } from "@/lib/werkstatt/listen";
import type { WerkstattRechnung, WerkstattWerte } from "@/lib/werkstatt/typen";

/** Marktwert, Gehalt und Disziplinen mit den echten Spielregeln; die Spielerliste wird dabei nur gelesen. */
const NEU_ID = "werkstatt-neu";

function platzhalter(werte?: WerkstattWerte): Player {
  return {
    id: NEU_ID,
    name: NEU_ID,
    className: werte?.className ?? "Rogue",
    race: werte?.race ?? "Human",
    traitsPositive: werte?.traitsPositive ?? [],
    traitsNegative: werte?.traitsNegative ?? [],
    attributeSheetStats: werte ? { ...werte.attributes } : null,
    disciplineRatings: {},
    coreStats: {},
    preferredDisciplineIds: [],
    disciplineTierCounts: {},
  } as unknown as Player;
}

let grundlage: { kontext: LeagueRankContext; marktwerte: Map<string, number> } | null = null;
function basis() {
  if (!grundlage) {
    const spieler = werkstattBestand();
    const kontext = buildLeagueRankContext([...spieler, platzhalter()]);
    if (!kontext) throw new Error("werkstatt_bestand_doppelte_ids");
    grundlage = { kontext, marktwerte: computeLeagueMarketValueMapFromPlayers(spieler) };
  }
  return grundlage;
}

export function rechneVorschlag(werte: WerkstattWerte): WerkstattRechnung {
  const spieler = werkstattBestand();
  const { kontext, marktwerte: vorher } = basis();
  const eignung = buildLeagueDisciplineRatingsForOverride(kontext, NEU_ID, { ...werte.attributes });
  if (!eignung) throw new Error("werkstatt_eignung_fehlt");
  const neu = { ...platzhalter(werte), disciplineRatings: eignung } as unknown as Player;
  const nachher = computeLeagueMarketValueMapFromPlayers([...spieler, neu]);
  const wirtschaft = calculateImportedPlayerEconomy(neu, spieler, nachher);
  if (!wirtschaft) throw new Error("werkstatt_marktwert_fehlt");

  let verschoben = 0;
  let groesste = 0;
  let besser = 0;
  for (const p of spieler) {
    const a = vorher.get(p.id);
    const b = nachher.get(p.id);
    if (a != null && b != null) {
      const d = Math.abs(Number(a.toFixed(2)) - Number(b.toFixed(2)));
      if (d > 0.004) verschoben++;
      groesste = Math.max(groesste, d);
    }
    if (b != null && Number(b.toFixed(2)) > wirtschaft.marketValue) besser++;
  }
  const klassen = calculateDynamicClassScores({ ...werte.attributes });
  return {
    marktwert: wirtschaft.marketValue,
    gehalt: wirtschaft.salaryDemand,
    rangMarktwert: besser + 1,
    vonSpielern: spieler.length + 1,
    besteDisziplinen: Object.entries(eignung)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id, wert]) => ({ name: officialDisciplineWeightLabels[id as keyof typeof officialDisciplineWeightLabels] ?? id, wert })),
    klasseNachWerten: klassen.slice(0, 3).map((k) => k.className),
    platzDerKlasse: 1 + klassen.findIndex((k) => k.className === werte.className),
    andereSpieler: { verschoben, groessteAenderung: Number(groesste.toFixed(2)) },
  };
}
