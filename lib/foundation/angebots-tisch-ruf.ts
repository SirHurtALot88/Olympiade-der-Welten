/**
 * VERHANDLUNGSTISCH öffnen (Doku `docs/regeln/angebots-tisch.md`). Der eine Weg für jede Angebotskarte: `oeffneAngebotsTisch({ angebotId })`
 * für ein bestehendes Angebot (Verkauf oder Kauf), `oeffneAngebotsTisch({ playerId })` für ein neues Gebot. Das Fenster hängt einmal in der Spielhülle.
 * Leicht gehalten, damit jede Seite es laden kann; die Regeln selbst prüft der Server noch einmal.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { ANGEBOT_MAX_OFFEN_JE_KAEUFER, gespraechGrund } from "@/lib/market/angebot-gespraech";
import { angebotLebt, angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";
import { angebotsTischAktivFuer } from "@/lib/resolve/angebots-tisch";
import { verhandlungSpielraumAktivFuer } from "@/lib/resolve/verhandlung-spielraum";

export type AngebotsTischZiel = { angebotId?: string | null; playerId?: string | null };

export const ANGEBOTS_TISCH_EREIGNIS = "oly:angebots-tisch";

export function oeffneAngebotsTisch(ziel: AngebotsTischZiel): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<AngebotsTischZiel>(ANGEBOTS_TISCH_EREIGNIS, { detail: ziel }));
}

/** Führt die KI dieses Team (auch ein menschliches mit delegierten Transfers; Auslandsklubs immer)? */
function kiFuehrt(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  if (!team) return true;
  const settings = getTeamControlSettings(gameState, teamId);
  if ((settings?.controlMode ?? (team.humanControlled ? "manual" : "ai")) === "ai") return true;
  return isBereichDelegiert(settings, "transfers");
}

/** Gehört zu diesem Geschäft ein Tisch (nur neue Spiele, Gegenüber ist die KI, noch offen)? Ob es DEIN Team ist, prüft die Seite selbst. */
export function angebotsTischMoeglich(gameState: GameState, ziel: AngebotsTischZiel, meinTeamId: string | null = null): boolean {
  if (!angebotsTischAktivFuer(gameState)) return false;
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  if (angebotVorgangFuer(gameState, matchdayId) !== "neu" || !verhandlungSpielraumAktivFuer(gameState, matchdayId)) return false;
  if (ziel.angebotId) {
    const angebot = angeboteDerSaison(gameState).find((entry) => entry.id === ziel.angebotId);
    if (!angebot || !angebotLebt(angebot) || angebot.status === "angenommen") return false;
    if (kiFuehrt(gameState, angebot.verkaeuferTeamId)) return !kiFuehrt(gameState, angebot.kaeuferTeamId);
    // Verkauf: nur an einen KI-Käufer, der sein Limit kennt.
    return kiFuehrt(gameState, angebot.kaeuferTeamId) && angebot.kiZahlung != null;
  }
  if (!ziel.playerId) return false;
  const roster = gameState.rosters.find((entry) => entry.playerId === ziel.playerId);
  if (!roster || !kiFuehrt(gameState, roster.teamId)) return false;
  // Neues Gespräch: nur, wenn der Kaufweg es jetzt auch annimmt (Fenster, Sperren, Zusagen, zu viele offene Angebote).
  if (gespraechGrund(gameState, meinTeamId, ziel.playerId)) return false;
  return !meinTeamId || angeboteDerSaison(gameState).filter((e) => e.kaeuferTeamId === meinTeamId && angebotLebt(e)).length < ANGEBOT_MAX_OFFEN_JE_KAEUFER;
}
