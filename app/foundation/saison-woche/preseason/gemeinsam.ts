import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import type { DelegationBereich } from "@/lib/data/olyDataTypes";

const ZAHL = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });

/** Geldbetrag in C, wie in den Vorlagen („8 C“, „5,2 C“). */
export const c = (wert: number) => `${ZAHL.format(Math.round(wert * 10) / 10)} C`;

/** Ob das aktive Team diesen Bereich an die KI abgegeben hat (dann ist die Aufgabe nicht „offen“). */
export function abgegeben(props: Pick<WochenSeitenProps, "gameState" | "teamId">, bereich: DelegationBereich): boolean {
  const einstellung = buildTeamControlSettingsMap(props.gameState.teams, props.gameState.seasonState.teamControlSettings)[props.teamId];
  return isBereichDelegiert(einstellung, bereich);
}
