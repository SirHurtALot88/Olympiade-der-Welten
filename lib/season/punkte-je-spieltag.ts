/**
 * PUNKTE JE SPIELTAG (07.12., lib/resolve/punkte-regel.ts, docs/design/punkte-grossdisziplinen-07-12.md).
 *
 * Wie viele Tabellenpunkte ein Team an einem Spieltag hoechstens holen kann, seit die Groesse der Disziplin zaehlt: je Disziplin
 * die Hoechstpunktzahl ihrer Tafel (2 bei 2–4 Startern, 3 bei 5–6 Startern), zwei Disziplinen je Spieltag, also 4, 5 oder 6.
 * Starter und Regel kommen aus DERSELBEN Quelle wie die Buchung (`getSeasonDisciplineSchedule` + `punkteTafelFuer`); gebuchte
 * Spieltage zaehlen nicht mehr. Abnehmer: Titelrennen (letzter Spieltag), Vorstand „rechnerisch noch erreichbar“, „bis X Pkt“ im
 * Saisonstand, Arena-Stimmung (Ergebnis relativ zu den Hoechstpunkten).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { maxPunkteDerTafel, punkteTafelFuer } from "@/lib/resolve/punkte-regel";
import { getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";
import { DUELL_MAX_POINTS_PER_MATCHDAY } from "@/lib/season/title-race";

type Quelle = Pick<GameState, "season" | "seasonState" | "disciplines" | "scenarioMeta">;

/** Hoechstpunkte EINES Spieltags (Summe der Tafel-Hoechstwerte beider Disziplinen); `null` ohne Spielplan-Eintrag. */
export function maxPunkteDesSpieltags(gameState: Quelle, matchdayId: string, saveId?: string | null): number | null {
  // Unvollstaendige Spielstaende (Tests, Fruehphasen) haben keinen Spielplan: dann zaehlt der Rueckfall des Aufrufers.
  if (!Array.isArray(gameState?.disciplines) || !gameState.season || !gameState.seasonState) return null;
  let plan: ReturnType<typeof getSeasonDisciplineSchedule>;
  try {
    plan = getSeasonDisciplineSchedule(gameState as GameState, { saveId });
  } catch {
    return null;
  }
  const eintrag = plan.find((e) => e.matchdayId === matchdayId) ?? null;
  if (!eintrag) return null;
  const slots = [eintrag.discipline1, eintrag.discipline2].filter((s): s is NonNullable<typeof s> => s != null && Boolean(s.disciplineId));
  if (slots.length === 0) return null;
  return slots.reduce((summe, slot) => summe + maxPunkteDerTafel(punkteTafelFuer(gameState, matchdayId, slot.playerCount ?? null)), 0);
}

/** Hoechstpunkte je Spieltag, Rueckfall 4 (zwei Duelle zu je 2) ohne Spielplan-Eintrag. */
export function maxPunkteDesSpieltagsOderStandard(gameState: Quelle, matchdayId: string, saveId?: string | null): number {
  return maxPunkteDesSpieltags(gameState, matchdayId, saveId) ?? DUELL_MAX_POINTS_PER_MATCHDAY;
}

/** Die noch nicht gewerteten Spieltage der laufenden Saison (in Reihenfolge). */
export function offeneSpieltage(gameState: Quelle): string[] {
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  const gebucht = new Set((gameState.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === seasonId).map((r) => r.matchdayId));
  return (gameState.season?.matchdayIds ?? []).filter((id) => !gebucht.has(id));
}

/**
 * Hoechstpunkte, die in der laufenden Saison noch zu holen sind (alle offenen Spieltage). `offen` begrenzt auf bestimmte Spieltage
 * (z. B. nur den letzten). Ohne Spielplan-Eintrag zaehlt ein Spieltag 4.
 */
export function maxRestPunkte(gameState: Quelle, offen: readonly string[] = offeneSpieltage(gameState), saveId?: string | null): number {
  return offen.reduce((summe, id) => summe + maxPunkteDesSpieltagsOderStandard(gameState, id, saveId), 0);
}
