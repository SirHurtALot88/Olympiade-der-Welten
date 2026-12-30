/**
 * TEXT DER SCOUTING-GERÜCHTE (Liga-News, 13.12.): nur der Suchbereich eines Teams, nie Filter, Stärken oder Funde. Rein, ohne schwere Importe,
 * damit Postfach und Seite ihn lesen können, ohne die Bedarfsrechnung des Chefscouts zu laden.
 */
import { klubWerte, kurzmeldung } from "@/lib/text/kurzmeldung";
import type { GameState, ScoutGeruecht } from "@/lib/data/olyDataTypes";

const ACHSE_WORT: Record<string, string> = { pow: "Power (POW)", spe: "Speed (SPE)", men: "Mental (MEN)", soc: "Social (SOC)" };
const ROLLE_WORT: Record<string, string> = {
  nahkampf: "einen Nahkämpfer",
  fernkampf: "einen Fernkämpfer",
  magie: "einen Magier",
  heiler: "einen Heiler",
  assassine: "eine Assassine",
};

/** Was gesucht wird, als Wortgruppe („Spieler mit Speed (SPE)“, „Wettessen“, „einen Heiler“). */
export function scoutGeruchtBereichWort(gameState: Pick<GameState, "disciplines">, gerucht: Pick<ScoutGeruecht, "art" | "wert">): string {
  switch (gerucht.art) {
    case "achse": return `Spieler mit ${ACHSE_WORT[gerucht.wert] ?? gerucht.wert}`;
    case "disziplin": return `Verstärkung für ${gameState.disciplines?.find((d) => d.id === gerucht.wert)?.name ?? gerucht.wert}`;
    case "klasse": return `Spieler der Klasse ${gerucht.wert}`;
    case "rasse": return `Spieler der Rasse ${gerucht.wert}`;
    case "rolle": return ROLLE_WORT[gerucht.wert] ?? gerucht.wert;
    default: return gerucht.wert;
  }
}

/** Die Zeile der Liga-News: „Die Giants suchen Verstärkung für Wettessen, heißt es aus der Kabine.“ */
export function scoutGeruchtText(gameState: Pick<GameState, "teams" | "disciplines">, gerucht: ScoutGeruecht): { titel: string; text: string } | null {
  const team = gameState.teams.find((t) => t.teamId === gerucht.teamId);
  if (!team) return null;
  const was = scoutGeruchtBereichWort(gameState, gerucht);
  return {
    titel: `Gerücht: ${team.name} sucht ${was}`,
    text: kurzmeldung("geruecht", `geruecht:${gerucht.id}`, { ...klubWerte(team.teamId, team.name), was }),
  };
}
