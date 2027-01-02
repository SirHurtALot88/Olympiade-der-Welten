/**
 * MÜDIGKEITS-VORSCHAU DES TRANSFERMARKTS (Skizze 02.01.: „So müde wird dein Kader“): dieselbe Rechnung wie der Spiel-Forecast
 * (`kaderSpielForecast`), einmal mit dem heutigen Kader, einmal mit dem gewählten Spieler in einer Kopie des Spielstands.
 * REINE ANZEIGE: nichts wird geschrieben.
 *
 * SCOUTING-NEBEL: der fremde Spieler geht NIE als Kopie seines Datensatzes ein. Er wird aus einer Weißliste neu gebaut: Eignung je
 * Disziplin = Mitte der SICHTBAREN Spanne/Stufe (vom Aufrufer aus `SpielerSicht`), keine Traits, Trainingsstufe „mittel“, frisch
 * (Erschöpfung 0), keine Verletzung. Echt gelesen werden nur offene Angaben (Name, Volk, Geschlecht, Klasse; Alter über den Lebenslauf).
 *
 * Für beide Läufe gilt derselbe Vorschlag je Spieltag: gesetzte Aufstellungen künftiger Spieltage werden weggelassen (nur der laufende
 * Spieltag bleibt), sonst käme der Neue dort nie zum Einsatz und „ohne“/„mit“ wären nicht vergleichbar.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getPlayerGesamtFatigue } from "@/lib/fatigue/fatigue-injury-service";
import { kaderSpielForecast, type KaderForecast } from "@/lib/training/spiel-forecast";

export type VorschauKandidat = {
  playerId: string;
  /** Eignung je Disziplin-Id: nur sichtbare Werte (Mitte der Spanne). Fehlende zählen als unbekannt. */
  eignung: Readonly<Record<string, number>>;
};

export type MuedeTag = { nummer: number; ohne: number; mit: number | null };

export type MuedeVorschau = {
  tage: MuedeTag[];
  /** Eigene Spieler, die der Neue am stärksten entlastet (Ø Erschöpfung über die restlichen Spieltage), stärkste zuerst. */
  entlastet: Array<{ playerId: string; punkte: number }>;
  /** Höchste erwartete Erschöpfung des Neuen bis Saisonende (`null` ohne Kandidat). */
  kandidatSpitze: number | null;
};

const mittel = (werte: number[]) => (werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : 0);

function ohneKuenftigeAufstellungen(gameState: GameState, teamId: string): GameState {
  const aktuell = gameState.matchdayState?.matchdayId ?? null;
  const drafts = gameState.seasonState?.lineupDrafts;
  if (!drafts?.length) return gameState;
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, lineupDrafts: drafts.filter((d) => d.teamId !== teamId || d.matchdayId === aktuell) },
  };
}

/** Der Neue als Weißlisten-Datensatz: nichts Verdecktes kommt mit. */
export function baueSichtSpieler(gameState: GameState, kandidat: VorschauKandidat): Player {
  const echt = gameState.players.find((p) => p.id === kandidat.playerId);
  return {
    id: kandidat.playerId,
    name: echt?.name ?? kandidat.playerId,
    race: echt?.race,
    gender: echt?.gender,
    className: echt?.className,
    traitsPositive: [],
    traitsNegative: [],
    trainingMode: "mittel",
    fatigue: 0,
    disciplineRatings: { ...kandidat.eignung },
  } as unknown as Player;
}

/** Kopie des Spielstands mit dem Neuen im Kader des Teams. */
export function mitKandidat(gameState: GameState, teamId: string, kandidat: VorschauKandidat): GameState {
  const neu = baueSichtSpieler(gameState, kandidat);
  const da = gameState.players.some((p) => p.id === kandidat.playerId);
  return {
    ...gameState,
    players: da ? gameState.players.map((p) => (p.id === kandidat.playerId ? neu : p)) : [...gameState.players, neu],
    rosters: [
      ...gameState.rosters.filter((r) => r.playerId !== kandidat.playerId),
      { id: `vorschau-${kandidat.playerId}`, teamId, playerId: kandidat.playerId } as unknown as GameState["rosters"][number],
    ],
    seasonState: {
      ...gameState.seasonState,
      playerAvailabilityState: (gameState.seasonState?.playerAvailabilityState ?? []).filter((e) => e.playerId !== kandidat.playerId),
    },
  };
}

const basisCache = new WeakMap<GameState, Map<string, { state: GameState; forecast: KaderForecast }>>();

function basis(gameState: GameState, teamId: string) {
  let je = basisCache.get(gameState);
  if (!je) basisCache.set(gameState, (je = new Map()));
  let eintrag = je.get(teamId);
  if (!eintrag) {
    const state = ohneKuenftigeAufstellungen(gameState, teamId);
    je.set(teamId, (eintrag = { state, forecast: kaderSpielForecast(state, teamId) }));
  }
  return eintrag;
}

export function baueMuedeVorschau(gameState: GameState, teamId: string, kandidat: VorschauKandidat | null): MuedeVorschau {
  const { state, forecast: ohne } = basis(gameState, teamId);
  const eigene = [...ohne.keys()].filter((id) => id !== kandidat?.playerId);
  const dabei = kandidat && !ohne.has(kandidat.playerId);
  const mit = dabei ? kaderSpielForecast(mitKandidat(state, teamId, kandidat), teamId) : null;
  const vorlage = ohne.get(eigene[0] ?? "") ?? [];
  const tage = vorlage.map((tag, i) => ({
    nummer: tag.nummer,
    // Gemittelt wird immer über denselben Kader (die eigenen Spieler), sonst senkte der frische Neue allein den Schnitt.
    ohne: mittel(eigene.map((id) => ohne.get(id)![i]!.erschoepfung)),
    mit: mit ? mittel(eigene.map((id) => mit.get(id)![i]!.erschoepfung)) : null,
  }));
  const entlastet = mit
    ? eigene
        .map((id) => ({ playerId: id, punkte: mittel(ohne.get(id)!.map((t, i) => t.erschoepfung - mit.get(id)![i]!.erschoepfung)) }))
        .filter((e) => e.punkte >= 0.5)
        .sort((a, b) => b.punkte - a.punkte || a.playerId.localeCompare(b.playerId))
        .slice(0, 3)
    : [];
  const neu = mit && kandidat ? mit.get(kandidat.playerId) : null;
  return { tage, entlastet, kandidatSpitze: neu && neu.length ? Math.max(...neu.map((t) => t.erschoepfung)) : null };
}

/** Heutige Erschöpfung (Konto + Trainingsschicht) je eigenem Spieler, dieselbe Zahl wie überall. */
export function heutigeErschoepfung(gameState: GameState, teamId: string): Map<string, number> {
  const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return new Map(gameState.players.filter((p) => ids.has(p.id)).map((p) => [p.id, getPlayerGesamtFatigue(gameState, p, teamId)] as const));
}
