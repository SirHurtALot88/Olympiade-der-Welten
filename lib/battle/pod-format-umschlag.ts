/**
 * DER GANZE REGEL-UMSCHLAG DER KAMPF-GRUPPEN (02.01., docs/regeln/gezeigt-gebucht.md): Battlefield und Mini-DM buchten ohne
 * `formatByDisciplineId`, die Arena zeigte mit. Unter `podKampfart` = "neu" bekommt die Buchung denselben Umschlag.
 * EINE Quelle fuer Node-Runner, Chromium-Runner und Eingabe-Hash; unter "alt" bleibt alles Zeichen fuer Zeichen wie vorher.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { arenaFormatByDisciplineId, type ArenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { podKampfartFuer } from "@/lib/resolve/pod-kampfart";

export function podFormatUmschlag(
  gameState: GameState,
  disziplin: "battlefield" | "mini-dm",
  matchdayId: string | null | undefined,
): { formatByDisciplineId?: ArenaFormatByDisciplineId } {
  if (podKampfartFuer(gameState, matchdayId) !== "neu") return {};
  const format = arenaFormatByDisciplineId(gameState, matchdayId, disziplin);
  return format ? { formatByDisciplineId: format } : {};
}
