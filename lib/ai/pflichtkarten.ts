/**
 * PFLICHTKARTEN FÜR DEN MENSCHEN (30.12.): „Beste Aufstellung“ und „Karten automatisch legen“ legen die heute fälligen
 * Minuskarten mit. Die Wahl trifft dieselbe Logik wie für KI-Teams (`buildAiLegacyLineupModifiers`); von deren Zug werden
 * nur so viele Minuskarten übernommen, wie heute Pflicht sind (`minuskartenFristFuer`). Selbst gelegte Karten bleiben.
 */
import { buildAiLegacyLineupModifiers, ergaenzeDelegierteFormkarten } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import type { GameState, LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import {
  calculateFormModifierForSide,
  ensureLocalFormCardsForSeason,
  getFormCardColorForDisciplineCategory,
  getTeamFormCardOptions,
  normalizeLineupDraftModifiers,
} from "@/lib/lineups/legacy-lineup-modifiers";
import { loadLocalLegacyLineupContextFromGameState } from "@/lib/lineups/legacy-lineup-local-service";
import type { LegacyLineupEntryInput, LegacyLineupKeyParams, LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { minuskartenFristFuer, mitHeutigerWahl } from "@/lib/lineups/minuskarten-frist";
import { farbregelAusRegeln } from "@/lib/morale/form-moral-regeln";
import { getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";

const SEITEN = ["d1", "d2"] as const;
type Seite = (typeof SEITEN)[number];

export type PflichtKartenErgebnis = {
  modifiers: LineupDraftModifiers;
  /** So viele wurden gelegt. */
  gelegt: number;
  /** So viele fehlen danach noch (kein freier Platz, ohne eine eigene Karte zu verdrängen). */
  fehlen: number;
  /** Strafpunkte am Saisonende, wenn die fehlenden liegen bleiben. */
  punkte: number;
};

export function ergaenzePflichtKarten(input: {
  context: LegacyLineupLoadedContext;
  entries: LegacyLineupEntryInput[];
  modifiers: LineupDraftModifiers | null | undefined;
}): PflichtKartenErgebnis {
  const { context, entries } = input;
  const modifiers = normalizeLineupDraftModifiers(input.modifiers);
  const gameState = context.gameState;
  const teamId = context.teamId;
  const frist = gameState && teamId ? minuskartenFristFuer(gameState, teamId, { heuteModifiers: modifiers }) : null;
  const bedarf = frist?.heutePflicht ?? 0;
  if (!gameState || !frist || bedarf <= 0) return { modifiers, gelegt: 0, fehlen: 0, punkte: 0 };

  // Verbraucht ist, was der Bildschirm zeigt, nicht der zuletzt gespeicherte Entwurf von heute.
  const karten = getTeamFormCardOptions({
    gameState: mitHeutigerWahl(gameState, teamId, modifiers),
    seasonId: gameState.season.id,
    teamId,
  });
  const offeneMinus = karten.filter((karte) => karte.value < 0 && !karte.isUsed);
  const ki = buildAiLegacyLineupModifiers({ ...context, formCards: karten }, entries);

  const stand = getMatchdayScoringProgress(gameState, gameState.matchdayState.matchdayId);
  const vertrag = { d1: context.matchdayContract?.discipline1 ?? null, d2: context.matchdayContract?.discipline2 ?? null };
  const minusIds = new Set(karten.filter((karte) => karte.value < 0).map((karte) => karte.id));
  const platzFrei = (seite: Seite) =>
    Boolean(vertrag[seite]?.disciplineId) &&
    !stand[seite].scored &&
    !minusIds.has(modifiers[seite].primaryFormCardId ?? "") &&
    !(modifiers[seite].primaryFormCardId && modifiers[seite].secondaryFormCardId);

  const schaden = (seite: Seite, cardId: string) => {
    const { formModifier } = calculateFormModifierForSide({
      modifiers: { ...modifiers, [seite]: { ...modifiers[seite], primaryFormCardId: cardId, secondaryFormCardId: null } },
      disciplineSide: seite,
      disciplineColor: getFormCardColorForDisciplineCategory(vertrag[seite]?.category),
      playerCount: Math.max(1, entries.filter((entry) => entry.disciplineSide === seite && entry.activePlayerId).length),
      formCards: karten,
      farbregel: farbregelAusRegeln(context.formMoralRegeln),
    });
    return -formModifier;
  };

  const vergeben = new Set<string>();
  let gelegt = 0;
  const lege = (seite: Seite, cardId: string) => {
    const vorher = modifiers[seite].primaryFormCardId ?? null;
    modifiers[seite] = { ...modifiers[seite], primaryFormCardId: cardId, secondaryFormCardId: vorher ?? modifiers[seite].secondaryFormCardId ?? null };
    vergeben.add(cardId);
    gelegt += 1;
  };

  // 1. Wo und was die KI-Logik heute selbst an Minuskarten legt, die schonendste zuerst.
  const vorschlaege = SEITEN.flatMap((seite) => {
    const cardId = ki[seite].primaryFormCardId ?? "";
    return offeneMinus.some((karte) => karte.id === cardId) ? [{ seite, cardId }] : [];
  }).sort((a, b) => schaden(a.seite, a.cardId) - schaden(b.seite, b.cardId));
  for (const { seite, cardId } of vorschlaege) {
    if (gelegt < bedarf && platzFrei(seite) && !vergeben.has(cardId)) lege(seite, cardId);
  }

  // 2. Reicht das nicht (z. B. weil der Platz der KI schon belegt ist): die übrige Paarung mit dem kleinsten Abzug.
  while (gelegt < bedarf) {
    const paare = SEITEN.filter(platzFrei).flatMap((seite) =>
      offeneMinus.filter((karte) => !vergeben.has(karte.id)).map((karte) => ({ seite, cardId: karte.id })),
    );
    const bestes = paare.sort((a, b) => schaden(a.seite, a.cardId) - schaden(b.seite, b.cardId))[0];
    if (!bestes) break;
    lege(bestes.seite, bestes.cardId);
  }

  const rest = minuskartenFristFuer(gameState, teamId, { heuteModifiers: modifiers });
  const fehlen = Math.max(0, bedarf - gelegt);
  return { modifiers, gelegt, fehlen, punkte: fehlen > 0 ? (rest?.verpasstPunkte || frist.verpasstPunkte) : 0 };
}

/**
 * Derselbe Weg auf dem Spielstand (Server): `modifiers ?? gespeicherter Entwurf` von heute. Bei delegierter
 * Einsatzliste legt die KI ihre Karten ohnehin vor dem Sperren, dort wird nichts gemeldet und nichts doppelt gelegt.
 */
export function pflichtKartenAufSpielstand(input: {
  gameState: GameState;
  params: LegacyLineupKeyParams;
  entries: LegacyLineupEntryInput[];
  modifiers: LineupDraftModifiers | null | undefined;
}): PflichtKartenErgebnis {
  const { params, entries } = input;
  const entwurf = (input.gameState.seasonState.lineupDrafts ?? []).find(
    (d) => d.seasonId === params.seasonId && d.matchdayId === params.matchdayId && d.teamId === params.teamId,
  );
  const basis = normalizeLineupDraftModifiers(
    ergaenzeDelegierteFormkarten({ ...input, modifiers: input.modifiers ?? entwurf?.modifiers }),
  );
  const nichts: PflichtKartenErgebnis = { modifiers: basis, gelegt: 0, fehlen: 0, punkte: 0 };
  if (input.gameState.matchdayState.matchdayId !== params.matchdayId) return nichts;
  if (!minuskartenFristFuer(input.gameState, params.teamId, { heuteModifiers: basis })?.heutePflicht) return nichts;
  const context = loadLocalLegacyLineupContextFromGameState(
    ensureLocalFormCardsForSeason(input.gameState, params.saveId, params.seasonId),
    params,
  );
  return context.ok ? ergaenzePflichtKarten({ context: context.context, entries, modifiers: basis }) : nichts;
}

/** Was beim Abgeben noch fehlt, ohne etwas zu legen. */
export function pflichtKartenOffen(input: {
  gameState: GameState;
  params: LegacyLineupKeyParams;
  modifiers: LineupDraftModifiers | null | undefined;
  entries: LegacyLineupEntryInput[];
}): { fehlen: number; punkte: number } {
  if (input.gameState.matchdayState.matchdayId !== input.params.matchdayId) return { fehlen: 0, punkte: 0 };
  const entwurf = (input.gameState.seasonState.lineupDrafts ?? []).find(
    (d) =>
      d.seasonId === input.params.seasonId && d.matchdayId === input.params.matchdayId && d.teamId === input.params.teamId,
  );
  const basis = normalizeLineupDraftModifiers(
    ergaenzeDelegierteFormkarten({ ...input, modifiers: input.modifiers ?? entwurf?.modifiers }),
  );
  const frist = minuskartenFristFuer(input.gameState, input.params.teamId, { heuteModifiers: basis });
  return { fehlen: frist?.heutePflicht ?? 0, punkte: frist?.heutePflicht ? frist.verpasstPunkte : 0 };
}
