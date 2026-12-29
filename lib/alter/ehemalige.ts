/**
 * EHEMALIGE (28.12., Teil `nachfolger`): wer die Karriere beendet hat und einen Nachfolger bekam, verlaesst `players`
 * und liegt hier als Akte (`seasonState.ehemalige`, je alte Kennung). Rekorde, Bestenlisten, Chronik, Zeitung und
 * Profil finden ihn ueber `mitEhemaligen`. NUR LESEN: nie den so ergaenzten Stand speichern, sonst waere der
 * Ehemalige wieder ein freier Spieler.
 */
import type { EhemaligerSpieler, GameState, Player } from "@/lib/data/olyDataTypes";

export function ehemaligeVon(gameState: Pick<GameState, "seasonState">): Record<string, EhemaligerSpieler> {
  return gameState.seasonState?.ehemalige ?? {};
}

export function ehemaligerVon(gameState: Pick<GameState, "seasonState">, playerId: string): EhemaligerSpieler | null {
  return gameState.seasonState?.ehemalige?.[playerId] ?? null;
}

/** Die schlanke Akte (Welt) traegt nur Name, Bild, Volk und Zahlen; die Anzeigen erwarten leere Listen statt nichts. */
function vollstaendig(spieler: Player): Player {
  const leer: Partial<Player> = {
    salaryDemand: 0, subclasses: [], traitsPositive: [], traitsNegative: [], preferredDisciplineIds: [], disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 }, flavorEn: "", flavorDe: "", fatigue: 0, form: 0,
  };
  return { ...leer, ...spieler };
}

const zwischenspeicher = new WeakMap<object, WeakMap<object, unknown>>();

/** Der Spielstand mit den Ehemaligen in `players`, nur fuer Anzeigen ueber vergangene Saisons. Ohne Ehemalige dieselbe Referenz. */
export function mitEhemaligen<T extends Pick<GameState, "players" | "seasonState">>(gameState: T): T {
  const liste = gameState.seasonState?.ehemalige;
  if (!liste) return gameState;
  let jeSpieler = zwischenspeicher.get(liste);
  if (!jeSpieler) zwischenspeicher.set(liste, (jeSpieler = new WeakMap()));
  let aus = jeSpieler.get(gameState) as T | undefined;
  if (!aus) {
    const da = new Set(gameState.players.map((p) => p.id));
    const alte = Object.values(liste).filter((e) => !da.has(e.spieler.id)).map((e) => vollstaendig(e.spieler));
    aus = alte.length > 0 ? { ...gameState, players: [...gameState.players, ...alte] as Player[] } : gameState;
    jeSpieler.set(gameState, aus);
  }
  return aus;
}

export type NachfolgeVerweise = {
  /** Der Vorgaenger dieses Spielers. */
  vorgaenger: { playerId: string; name: string } | null;
  /** Der Nachfolger dieses (ehemaligen) Spielers. */
  nachfolger: { playerId: string; name: string } | null;
  /** Gesetzt, wenn der Spieler selbst ein Ehemaliger ist. */
  karriereEnde: { saison: number; alter: number } | null;
  /** Gesetzt, wenn vom Ehemaligen nur die schlanke Akte geblieben ist (war nie in unseren Klubs). */
  kurzakte: boolean;
};

export function nachfolgeVerweise(gameState: Pick<GameState, "players" | "seasonState">, playerId: string): NachfolgeVerweise | null {
  const alt = ehemaligerVon(gameState, playerId);
  const spieler = alt?.spieler ?? gameState.players.find((p) => p.id === playerId) ?? null;
  const nachfolge = spieler?.nachfolge ?? null;
  if (!alt && !nachfolge) return null;
  const nachfolgerId = alt?.nachfolgerId ?? null;
  const nachfolger = nachfolgerId
    ? gameState.players.find((p) => p.id === nachfolgerId) ?? ehemaligerVon(gameState, nachfolgerId)?.spieler ?? null
    : null;
  return {
    vorgaenger: nachfolge ? { playerId: nachfolge.vorgaengerId, name: nachfolge.vorgaengerName } : null,
    nachfolger: nachfolger ? { playerId: nachfolger.id, name: nachfolger.name } : null,
    karriereEnde: alt ? { saison: alt.saison, alter: alt.alter } : null,
    kurzakte: Boolean(alt && !alt.spieler.disciplineRatings),
  };
}
