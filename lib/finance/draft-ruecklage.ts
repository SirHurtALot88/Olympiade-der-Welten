/**
 * RÜCKLAGE IM STARTDRAFT (24.12., Stempel `seasonState.draftRuecklageFest`, `docs/regeln/start-ziele.md`).
 *
 * Chris: „dann müsste die wahl dort ja auch ausgegraut sein und nicht dass ich was anklicke und noch bonus vertrauen erzeuge“.
 * Im Startdraft zählt die ganze Kasse über der Rücklage nach Finanzwert (`kiGeldNutzen`), egal welche Stufe gewählt ist. Deshalb steht die Stufe dort fest auf „Normal“:
 * keine Punkte, kein Vertrauen, kein Anzapfen, auch nicht über den Server, für Mensch und KI gleich. Eine schon unterschriebene Vereinbarung bleibt, wie sie ist.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { draftRuecklageFestFuer } from "@/lib/resolve/draft-ruecklage-fest";
import { kiGeldNutzenAktivFuer } from "@/lib/resolve/ki-geld-nutzen";

export const DRAFT_RUECKLAGE_GRUND =
  "Im Startdraft zählt die ganze Kasse über der Rücklage, die Stufe ändert dort nichts. Sie steht fest auf „Normal“ und ist ab dem nächsten Vorstandsgespräch wählbar.";

/** Vor und im Startdraft? Ohne angelegten Draft: erste Saison, noch kein Spieler gekauft (die Startzuteilung Nula zählt nicht). */
export function vorOderImStartdraft(gameState: GameState): boolean {
  const draft = gameState.seasonState?.ligaDraft;
  if (draft) return draft.status !== "fertig";
  if (Number(/(\d+)\s*$/.exec(gameState.season?.id ?? "")?.[1] ?? 0) !== 1) return false;
  return (gameState.rosters?.length ?? 0) <= 1;
}

export function ruecklageImStartdraftFest(gameState: GameState): boolean {
  return vorOderImStartdraft(gameState) && kiGeldNutzenAktivFuer(gameState) && draftRuecklageFestFuer(gameState) === "neu";
}
