/** KLASSEN-AUSGLEICH im Postfach: ein Brief zum Saisonstart für alle eigenen Spieler mit neuer Klasse (bei einem Wechsel mit Grund und Akte, sonst gemeinsam mit allen Namen). Reine Information. */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { baueKlassenListe } from "@/lib/training/klassen-liste";

export const KLASSEN_QUELLE = "klassen_wechsel";

export function buildKlassenMeldungen(input: { saveId: string; gameState: GameState; teamId: string; createdAt: string }): GameInboxItem[] {
  const zeilen = baueKlassenListe(input.gameState, input.teamId).filter((z) => z.eigen);
  if (!zeilen.length) return [];
  const saison = input.gameState.season.id;
  // Erst in der neuen Saison zählt ein gewerteter Spieltag: direkt nach der Abrechnung ist die alte Saison noch die laufende.
  const gewertet = saison !== input.gameState.seasonState.klassenBuch?.saisonId && (input.gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === saison);
  const einer = zeilen.length === 1 ? zeilen[0]! : null;
  const farbe = "Die Farbe gilt für die ganze Saison, auch für die Formkarten.";
  return [
    {
      itemId: `klasse:${input.saveId}:${input.gameState.seasonState.klassenBuch?.saisonId}:${input.teamId}`,
      saveId: input.saveId,
      seasonId: saison,
      matchday: input.gameState.matchdayState.matchdayId,
      teamId: input.teamId,
      ...(einer ? { playerId: einer.playerId } : {}),
      category: "news" as const,
      severity: "info" as const,
      title: einer ? `${einer.name} ist jetzt ${einer.nach} (vorher ${einer.von})` : `${zeilen.length} Spieler haben eine neue Klasse`,
      description: einer ? `${einer.grund} ${farbe}` : `${zeilen.map((z) => `${z.name}: ${z.von} → ${z.nach}`).join(" · ")}. ${farbe}`,
      ctaLabel: einer ? "Akte öffnen" : "Gründe im Training ansehen",
      targetView: einer ? "playerProfile" : "trainingCompact",
      targetParams: einer ? { team: input.teamId, player: einer.playerId, tab: "career" } : { team: input.teamId },
      // Frisch bis zum ersten gewerteten Spieltag, danach erledigt.
      status: gewertet ? ("done" as const) : ("open" as const),
      createdAt: input.createdAt,
      source: KLASSEN_QUELLE,
    },
  ];
}
