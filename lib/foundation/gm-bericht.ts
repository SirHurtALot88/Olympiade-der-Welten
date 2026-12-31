/**
 * GM-BERICHT (31.12., Chris: Halbautomatik regelt auch die neuen Dinge): was der eigene GM in einem abgegebenen Bereich
 * entschieden hat, steht kurz im Postfach. Nur Information, nie etwas zum Klicken. Nur menschliche Klubs.
 */
import type { GameInboxItem, GameState, GmBerichtEintrag } from "@/lib/data/olyDataTypes";

export const GM_BERICHT_QUELLE = "gm_bericht";
export const GM_BERICHT_HOECHSTENS = 40;

export function mitGmBericht(gameState: GameState, eintrag: Omit<GmBerichtEintrag, "id" | "seasonId" | "matchdayId"> & { matchdayId?: string }): GameState {
  const seasonId = gameState.season.id;
  const matchdayId = eintrag.matchdayId ?? gameState.matchdayState?.matchdayId ?? "";
  const id = `${seasonId}:${matchdayId}:${eintrag.teamId}:${eintrag.art}:${eintrag.schluessel}`;
  const bisher = gameState.seasonState.gmBerichte ?? [];
  if (bisher.some((e) => e.id === id)) return gameState;
  const neu: GmBerichtEintrag = { ...eintrag, id, seasonId, matchdayId };
  return { ...gameState, seasonState: { ...gameState.seasonState, gmBerichte: [...bisher, neu].slice(-GM_BERICHT_HOECHSTENS) } };
}

/** Absender im Postfach: Gebäude, Vorstand, Markt, sonst Liga & Spieltag. */
const ART: Record<GmBerichtEintrag["art"], GameInboxItem["category"]> = {
  reparatur: "facility",
  aufloesung: "transfer",
  kredit: "finance",
  ansage: "task",
};

const ZIEL: Record<GmBerichtEintrag["art"], GameInboxItem["targetView"]> = {
  reparatur: "trainingV2",
  aufloesung: "teams",
  kredit: "finances",
  ansage: "home",
};

export function buildGmBerichtMeldungen(input: { saveId: string; gameState: GameState; teamId: string; createdAt: string }): GameInboxItem[] {
  const { gameState, teamId } = input;
  const seasonId = gameState.season.id;
  const matchdayId = gameState.matchdayState?.matchdayId ?? "";
  const amAnfang = (gameState.season.matchdayIds?.indexOf(matchdayId) ?? 0) <= 0;
  return (gameState.seasonState.gmBerichte ?? [])
    .filter((e) => e.teamId === teamId)
    // Frisch bis zum naechsten Spieltag; was am Saisonende geschah, bleibt bis zum ersten Spieltag der neuen Saison.
    .filter((e) => (e.seasonId === seasonId && e.matchdayId === matchdayId) || (e.seasonId !== seasonId && amAnfang))
    .map((e) => ({
      itemId: `${GM_BERICHT_QUELLE}:${e.id}`,
      saveId: input.saveId,
      seasonId,
      matchday: matchdayId,
      teamId,
      playerId: e.playerId ?? null,
      category: ART[e.art],
      severity: "info" as const,
      title: e.titel,
      description: e.text,
      ctaLabel: null,
      targetView: ZIEL[e.art],
      targetParams: { team: teamId },
      status: "open" as const,
      createdAt: input.createdAt,
      source: GM_BERICHT_QUELLE,
    }));
}
