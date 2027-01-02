/**
 * GEMEINSAMER RANG BEIM ANLEGEN (02.01.): Disziplinwerte, Marktwert und Gehalt sind Rangwerte. Die Figuren der Werkstatt kamen mit eigenen
 * Werten dazu, die Spielerliste blieb nur unter sich gerankt; am 1. Spieltag rechnete das Training dann alle gemeinsam und viele Werte fielen
 * auf einen Schlag. Hier wird die ganze Welt schon beim Anlegen gemeinsam gerankt. Nur neue Spiele; `OLY_START_RANG=alt` schaltet zurück.
 * NUR SERVER.
 */
import type { Player } from "@/lib/data/olyDataTypes";
import {
  buildCoreStatsFromDisciplineRatings,
  buildLeagueDisciplineRatingsForPlayers,
} from "@/lib/player-formulas/discipline-rating-engine";
import { calculateImportedPlayerEconomy } from "@/lib/player-formulas/imported-player-economy";
import { computeLeagueMarketValueMapFromPlayers } from "@/lib/player-formulas/league-market-value-snapshot";

export const startRangAn = () => !["alt", "aus", "0", "false"].includes((process.env["OLY_START_RANG"] ?? "").trim().toLowerCase());

const runde = (x: number) => Number(x.toFixed(2));
const mittel = (werte: number[]) => (werte.length ? werte.reduce((s, x) => s + x, 0) / werte.length : 0);

export function mitGemeinsamemRang(welt: readonly Player[]): Player[] {
  const ratings = buildLeagueDisciplineRatingsForPlayers([...welt], "alt");
  const gerankt = welt.map((p) => {
    const neu = ratings.get(p.id);
    if (!neu) return p;
    const werte = Object.values(neu);
    // Gesamtwert und Potenzial rücken um denselben Betrag wie der Disziplin-Schnitt.
    const delta = mittel(werte) - mittel(Object.values(p.disciplineRatings ?? {}));
    const kernAlt = buildCoreStatsFromDisciplineRatings(p.disciplineRatings ?? {}, p.coreStats);
    const kernNeu = buildCoreStatsFromDisciplineRatings(neu, p.coreStats);
    const coreStats = { ...p.coreStats };
    for (const k of Object.keys(coreStats) as Array<keyof typeof coreStats>) coreStats[k] = runde((coreStats[k] ?? 0) + (kernNeu[k] ?? 0) - (kernAlt[k] ?? 0));
    return {
      ...p,
      disciplineRatings: neu,
      coreStats,
      disciplineTierCounts: {
        above20: werte.filter((w) => w > 20).length,
        above40: werte.filter((w) => w > 40).length,
        above60: werte.filter((w) => w > 60).length,
        above80: werte.filter((w) => w > 80).length,
      },
      rating: runde(p.rating + delta),
      ...(typeof p.potential === "number" ? { potential: runde(p.potential + delta) } : {}),
    };
  });

  const marktwerte = computeLeagueMarketValueMapFromPlayers(gerankt);
  return gerankt.map((p) => {
    const wirtschaft = calculateImportedPlayerEconomy(p, gerankt, marktwerte);
    return wirtschaft ? { ...p, ...wirtschaft, cost: p.cost === p.marketValue ? wirtschaft.marketValue : p.cost } : p;
  });
}
