/** KLASSEN-AUSGLEICH: die Wechsel zum Saisonstart als Liste (Training, Postfach). Liest nur `seasonState.klassenBuch`. */
import type { GameState } from "@/lib/data/olyDataTypes";

export type KlassenListenZeile = { playerId: string; name: string; teamId: string | null; teamKurz: string | null; von: string; nach: string; grund: string; eigen: boolean };

const saisonNummer = (id: string) => Number(id.match(/(\d+)$/)?.[1] ?? 0);

/** Wechsel, die für die laufende Saison (bzw. gerade abgerechnet, vor dem Start) gelten; eigene Spieler zuerst. */
export function baueKlassenListe(gameState: Pick<GameState, "season" | "seasonState" | "players" | "rosters" | "teams">, teamId: string | null | undefined): KlassenListenZeile[] {
  const buch = gameState.seasonState.klassenBuch;
  if (!buch?.saisonId || !buch.wechsel.length) return [];
  const abstand = saisonNummer(gameState.season.id) - saisonNummer(buch.saisonId);
  if (abstand !== 0 && abstand !== 1) return [];
  const spieler = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  const teamVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const kurz = new Map(gameState.teams.map((t) => [t.teamId, t.shortCode] as const));
  return buch.wechsel
    .flatMap((w) => {
      const name = spieler.get(w.playerId);
      const team = teamVon.get(w.playerId) ?? null;
      return name ? [{ playerId: w.playerId, name, teamId: team, teamKurz: team ? (kurz.get(team) ?? null) : null, von: w.von, nach: w.nach, grund: w.grund, eigen: team != null && team === teamId }] : [];
    })
    .sort((a, b) => Number(b.eigen) - Number(a.eigen) || Number(b.teamId != null) - Number(a.teamId != null) || a.name.localeCompare(b.name, "de"));
}
