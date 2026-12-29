/** KLASSEN-AUSGLEICH im Postfach: ein Brief je eigenem Spieler, der zum Saisonstart die Klasse gewechselt hat. Reine Information. */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { baueKlassenListe } from "@/lib/training/klassen-liste";

export const KLASSEN_QUELLE = "klassen_wechsel";

export function buildKlassenMeldungen(input: { saveId: string; gameState: GameState; teamId: string; createdAt: string }): GameInboxItem[] {
  const zeilen = baueKlassenListe(input.gameState, input.teamId).filter((z) => z.eigen);
  if (!zeilen.length) return [];
  const saison = input.gameState.season.id;
  // Erst in der neuen Saison zählt ein gewerteter Spieltag: direkt nach der Abrechnung ist die alte Saison noch die laufende.
  const gewertet = saison !== input.gameState.seasonState.klassenBuch?.saisonId && (input.gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === saison);
  return zeilen.map((z) => ({
    itemId: `klasse:${input.saveId}:${input.gameState.seasonState.klassenBuch?.saisonId}:${z.playerId}`,
    saveId: input.saveId,
    seasonId: saison,
    matchday: input.gameState.matchdayState.matchdayId,
    teamId: input.teamId,
    playerId: z.playerId,
    category: "news" as const,
    severity: "info" as const,
    title: `${z.name} ist jetzt ${z.nach} (vorher ${z.von})`,
    description: `${z.grund} Die Farbe gilt für die ganze Saison, auch für die Formkarten.`,
    ctaLabel: "Akte öffnen",
    targetView: "playerProfile",
    targetParams: { team: input.teamId, player: z.playerId, tab: "career" },
    // Frisch bis zum ersten gewerteten Spieltag, danach erledigt.
    status: gewertet ? ("done" as const) : ("open" as const),
    createdAt: input.createdAt,
    source: KLASSEN_QUELLE,
  }));
}
