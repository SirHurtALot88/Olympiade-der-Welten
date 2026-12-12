/**
 * Spielstand-Attrappe fuer die Kapitaens-Tests (07.12.). Kein Test selbst. Baut auf `ausruestung-hilfe.ts` (vier Teams, Battle) auf und gibt
 * T-H1 einen Kader aus den Death-Peaches-Spielern des Konzepts (Attribute und Traits wie im Abbild vom 07.12.).
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";

import { spielstand } from "./ausruestung-hilfe";

type Roh = [string, string, "f" | "m" | "n", string[], string[], Record<string, number>];

export const DP: Roh[] = [
  ["Vision", "Mage", "f", ["Ambitious", "Motivated", "Resourceful"], ["Mercenary", "ColdBlooded"], { intelligence: 95, awareness: 84, determination: 55, charisma: 45, will: 83, spirit: 61, torment: 37, stamina: 9 }],
  ["Seraphene", "Bard", "f", ["Eloquent", "Sexy"], ["Manipulative"], { stamina: 8, intelligence: 48, awareness: 57, determination: 62, charisma: 85, will: 55, spirit: 55, torment: 61 }],
  ["Flimmera", "Tactician", "f", ["Caring", "Healthy", "Loyal"], [], { stamina: 17, intelligence: 63, awareness: 77, determination: 45, charisma: 69, will: 51, spirit: 82, torment: 7 }],
  ["Devlish", "Sprinter", "f", ["Ambitious"], ["Lazy", "Maniupulative"], { stamina: 48, intelligence: 72, awareness: 71, determination: 61, charisma: 41, will: 23, spirit: 44, torment: 71 }],
  ["Bubblegrim", "Sprinter", "f", ["Sexy", "Flexible"], ["Diva", "Scandalous", "FaintHearted"], { stamina: 59, intelligence: 44, awareness: 66, determination: 52, charisma: 34, will: 38, spirit: 21, torment: 58 }],
  ["Runo", "Hero", "m", ["Flexible"], ["FaintHearted"], { stamina: 68, intelligence: 70, awareness: 40, determination: 46, charisma: 78, will: 58, spirit: 64, torment: 7 }],
];

export function spieler([name, klasse, gender, tp, tn, a]: Roh): Player {
  return {
    id: `p-${name.toLowerCase()}`,
    name,
    className: klasse,
    race: "Human",
    gender,
    traitsPositive: tp,
    traitsNegative: tn,
    coreStats: { pow: 40, spe: 40, men: 40, soc: 40 },
    attributeSheetStats: a,
    disciplineRatings: { "speed-schach": 60, hockey: 50 },
    rating: 60,
    ovr: 60,
    subclasses: [],
    preferredDisciplineIds: [],
  } as unknown as Player;
}

/** Battle-Spielstand mit Stempel `profil` (oder `alt`), T-H1 = Death-Peaches-Kader, T-K1 = drei Spieler. Teamfarbe T-H1: gelb (SOC). */
export function kapitaensStand(opts: { regel?: "profil" | "alt"; gebucht?: string[] } = {}): GameState {
  const g = spielstand({ gebucht: opts.gebucht ?? [] });
  const players = [...DP.map(spieler), ...["K1a", "K1b", "K1c"].map((n) => spieler([n, "Warlord", "m", ["Disciplined"], [], { charisma: 50, will: 50, spirit: 50, determination: 50, awareness: 50, intelligence: 50, stamina: 50, torment: 50 }]))];
  const rosters = players.map((p, i) => ({ id: `r-${p.id}`, teamId: i < DP.length ? "T-H1" : "T-K1", playerId: p.id, contractLength: 2, salary: 1 }));
  return {
    ...g,
    players,
    rosters,
    teamIdentities: g.teamIdentities.map((t) => (t.teamId === "T-H1" ? { ...t, pow: 10, spe: 10, men: 10, soc: 90 } : t)),
    teamCaptains: [],
    seasonState: { ...g.seasonState, kapitaensProfil: { seasonId: "s1", regel: opts.regel ?? "profil" }, playerAvailabilityState: [] },
  } as unknown as GameState;
}
