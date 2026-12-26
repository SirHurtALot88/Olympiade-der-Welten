/**
 * KI STELLT NACH FORM UND MORAL AUF (26.12., Folge zu M10 „Moral und Form zählen mehr“, Teil "staerke" der Regel `menschenRegel`;
 * docs/regeln/menschen.md). Die KI rechnet KEINE eigene Formel: Sie nimmt genau den Faktor, den auch die Wertung bucht
 * (Battle-Spiel: `buildFormMoralMultipliers`, wie die Arena in allen Disziplinen, auch die Mini-DM-Gruppen; ohne Arena: Form-
 * mal Moral-Wirkung der Legacy-Wertung). Ohne den Teil liefert alles hier `null`.
 * Wie konsequent ein Sportchef danach aufstellt, hängt an seinem Charakter (Anteil des Unterschieds, der in die Wahl eingeht).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import {
  buildFormMoralMultipliers,
  buildFormWirkungMap,
  formMoralStaerkeAktiv,
  isFormMoralEnabled,
  scaleArenaPlayerByMultiplier,
} from "@/lib/morale/form-moral-modifikator";
import { buildPlayerMoralePerformanceMap } from "@/lib/morale/player-morale-performance";
import { isBattleModeSave } from "@/lib/season/game-mode";

/** Stellschrauben (ungemessen): Anteil des gebuchten Unterschieds, den der Sportchef beim Aufstellen beachtet. */
export const KI_STIMMUNG = { sockel: 0.8, jeHarmonie: 0.06, jeStar: 0.05, min: 0.5, max: 1 } as const;

/** Harmonie-Trainer schauen auf die Laune, Star-Trainer stellen eher nach dem Namen auf. Fest, ohne Zufall. */
export function kiStimmungsKonsequenz(gameState: GameState, teamId: string): number {
  const bias = getTeamGeneralManager(gameState, teamId)?.profile.bias;
  const roh =
    KI_STIMMUNG.sockel +
    KI_STIMMUNG.jeHarmonie * ((bias?.harmonyStrictness ?? 5) - 5) -
    KI_STIMMUNG.jeStar * ((bias?.starPriority ?? 5) - 5);
  return Math.max(KI_STIMMUNG.min, Math.min(KI_STIMMUNG.max, roh));
}

/**
 * Disziplinwert, wie ihn die KI beim Aufstellen sieht: Eignung plus (Konsequenz × gebuchter Form-/Moral-Unterschied).
 * `null`, wenn der Teil in diesem Spiel nicht gilt; dann wählt die KI wie bisher.
 */
export function kiStimmungsWert(
  gameState: GameState | null | undefined,
  teamId: string,
): ((playerId: string, eignung: number) => number) | null {
  if (!gameState || !formMoralStaerkeAktiv(gameState)) return null;
  const gebucht = gebuchterWert(gameState, teamId);
  if (!gebucht) return null;
  const konsequenz = kiStimmungsKonsequenz(gameState, teamId);
  return (playerId, eignung) => eignung + konsequenz * (gebucht(playerId, eignung) - eignung);
}

/** Die Zahl, die die Wertung aus dieser Eignung macht (ohne Karten, Erschöpfung und Verletzung). */
function gebuchterWert(gameState: GameState, teamId: string): ((playerId: string, eignung: number) => number) | null {
  if (isBattleModeSave(gameState)) {
    if (!isFormMoralEnabled()) return null;
    const signale = buildFormMoralMultipliers(gameState, teamId);
    return (playerId, eignung) => {
      const faktor = signale.get(playerId)?.multiplier ?? 1;
      return scaleArenaPlayerByMultiplier({ d: { x: eignung }, a: {} }, faktor).d.x!;
    };
  }
  const roster = gameState.rosters.filter((entry) => entry.teamId === teamId);
  const moral = buildPlayerMoralePerformanceMap({ gameState, teamId, rosterEntries: roster });
  const form = buildFormWirkungMap(
    gameState,
    roster.map((entry) => entry.playerId),
  );
  return (playerId, eignung) => eignung * (moral?.[playerId]?.multiplier ?? 1) * (form?.[playerId]?.multiplier ?? 1);
}
