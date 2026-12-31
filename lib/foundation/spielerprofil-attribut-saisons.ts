/**
 * Reiter „Entwicklung“, Ansicht „Alle Saisons“: die zwölf Attribute eines Spielers zum Start der ersten Saison, am Ende jeder
 * abgeschlossenen Saison und heute. Quelle sind die Endstände im Saisonarchiv (`attributStaende`); was nicht gespeichert ist,
 * bleibt `null` und wird als „–“ gezeigt, nie als 0.
 */
import type { GameState, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { normalizePlayerAttributes } from "@/lib/training/organic-season-progression";

export type AttributSaisonSpalte = {
  id: string;
  titel: string;
  werte: Record<PlayerGeneratorAttributeName, number | null>;
  /** Schnitt der Zwölf; `null`, wenn ein Wert fehlt. */
  schnitt: number | null;
};

const rund = (w: number) => Math.round(w * 10) / 10;

function spalte(id: string, titel: string, liste: ReadonlyArray<number | null | undefined> | null | undefined): AttributSaisonSpalte {
  const werte = {} as AttributSaisonSpalte["werte"];
  playerGeneratorAttributeKeys.forEach((key, i) => {
    const w = liste?.[i];
    werte[key] = typeof w === "number" && Number.isFinite(w) ? rund(w) : null;
  });
  const alle = Object.values(werte);
  const schnitt = alle.every((w): w is number => w != null) ? rund(alle.reduce((s, w) => s + w, 0) / alle.length) : null;
  return { id, titel, werte, schnitt };
}

const saisonNummer = (seasonId: string) => Number(/\d+/.exec(seasonId)?.[0] ?? 0);

export function baueAttributSaisons(gameState: GameState, playerId: string): AttributSaisonSpalte[] {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return [];
  const aktuell = gameState.season.id;
  const vergangene = (gameState.seasonState.seasonSnapshots ?? [])
    .filter((s) => saisonNummer(s.seasonId) < saisonNummer(aktuell))
    .sort((a, b) => saisonNummer(a.seasonId) - saisonNummer(b.seasonId));
  const spalten: AttributSaisonSpalte[] = [];
  const erste = vergangene[0];
  if (erste) {
    const baseline = gameState.playerBaselines?.find((b) => b.playerId === playerId)?.attributes as Partial<Record<PlayerGeneratorAttributeName, number>> | undefined;
    const start = erste.attributStaende?.start?.[playerId] ?? (baseline ? playerGeneratorAttributeKeys.map((k) => baseline[k] ?? null) : null);
    spalten.push(spalte("start", `Start S${saisonNummer(erste.seasonId)}`, start));
  }
  for (const s of vergangene) spalten.push(spalte(s.seasonId, `Ende S${saisonNummer(s.seasonId)}`, s.attributStaende?.ende?.[playerId]));
  const jetzt = normalizePlayerAttributes(player);
  spalten.push(spalte("heute", `S${saisonNummer(aktuell)} heute`, jetzt ? playerGeneratorAttributeKeys.map((k) => jetzt[k]) : null));
  return spalten;
}
