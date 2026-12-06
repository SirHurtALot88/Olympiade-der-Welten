/**
 * GEZEIGT = GEBUCHT AUCH IM REPLAY (06.12., docs/design/replay-gebucht-06-12.md).
 *
 * Eine gebuchte Arena-Seite laesst sich erneut abspielen. Der Host baut die Motor-Nutzlast aber aus dem
 * AKTUELLEN Spielstand — und der hat sich nach der Buchung bewegt (Training je Spieltag hebt Attribute,
 * neue Verletzungen kosten 50 %, Aufstellungsentwuerfe werden aufgeloest). Gemessen am Live-Abbild
 * (06.12.): nach dem D2-Commit kippen Sieger in Breaking/I-Spy/Climbing, nach dem Spieltagswechsel sind
 * alle 32 Spiele anders. Die Endtafel zeigte trotzdem das gebuchte E1 — neben einem anderen Spiel.
 *
 * Abhilfe: beim Buchen legt der Apply je motor-gebuchter Disziplin die TEAM-EINGABEN des Laufs ab
 * (Kader, Aufstellung, Strategie je Team — genau die Teile des Eingabe-Hashes, die sich nach der
 * Buchung noch bewegen koennen). Saat, Kulisse, Format, Mutatoren, Pod-Zusammensetzung und k sind aus
 * Spielstand-IDs und Regel-Stempeln abgeleitet und bleiben fuer einen gebuchten Spieltag stehen; sie
 * reisen deshalb nicht mit. Ein Replay der gebuchten Seite speist den Motor dann mit diesen
 * gespeicherten Team-Eingaben statt mit dem heutigen Spielstand und zeigt bit-genau das gebuchte Spiel.
 *
 * Diese Datei ist rein (keine Node-Importe): der Client-Host und die Node-Runner lesen dieselben
 * Zugriffsfunktionen, damit Anzeige und Wächter-Test nie zwei Lesarten haben.
 */
import type { ArenaSpieler } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import type { ArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import type { ArenaStrategieByDisciplineId } from "@/lib/foundation/battle-arena/arena-strategie-adapter";

export const ARENA_REPLAY_VERSION = 1 as const;

/** Die Eingaben EINES Teams, wie sie in den gebuchten Lauf gingen. */
export type ArenaReplayTeam = {
  /** `buildArenaTeam(gameState, teamId, undefined, verletzungsstand)` zum Buchungszeitpunkt. */
  kader: ArenaSpieler[];
  /** `buildArenaAufstellung(gameState, teamId, matchdayId, verletzungsstand)` zum Buchungszeitpunkt. */
  aufstellung: ArenaAufstellung;
  /** `leseTeamStrategie(...)` fuer diese Disziplin, nur gesetzt, wenn die Vorlagen-Flagge an war und das Team eine hatte. */
  strategie?: string;
};

/** Die gespeicherten Eingaben einer motor-gebuchten Disziplin-Seite. */
export type ArenaReplayDisziplin = {
  version: typeof ARENA_REPLAY_VERSION;
  disciplineId: string;
  side: "d1" | "d2";
  /** Der Eingabe-Hash des Vorlaufs, gegen den die Team-Eingaben beim Buchen geprueft wurden. */
  eingabeHash: string;
  gebuchtAm: string;
  /** Spielgruppen (Fixture-Paar bzw. Pod, in Buchungsreihenfolge), deren Teams hier abgelegt sind. */
  gruppen: string[][];
  teams: Record<string, ArenaReplayTeam>;
};

/** Was die Arena fuer EIN eigenes Spiel bekommt (Antwort der Arena-Basis-Route, `replayDisciplineId`). */
export type ArenaReplayAntwort =
  | { status: "da"; disziplin: ArenaReplayDisziplin }
  /** Seite gebucht, aber ohne abgelegte Eingaben (alte Buchung, Hash wich ab, Spiel ohne Menschen). */
  | { status: "fehlt"; disziplin: null };

/** Zustand im Client: `laedt`, solange die Antwort aussteht — der Host haengt dann keinen Motor ein. */
export type ArenaReplayZustand = ArenaReplayAntwort | { status: "laedt"; disziplin: null };

export function replayTeam(replay: ArenaReplayDisziplin | null | undefined, teamId: string): ArenaReplayTeam | null {
  if (!replay || !teamId) return null;
  return replay.teams[teamId] ?? null;
}

/** Deckt die Ablage ALLE genannten Teams? Nur dann wird ueberlagert — nie halb gebucht, halb heute. */
export function replayDeckt(replay: ArenaReplayDisziplin | null | undefined, teamIds: readonly string[]): boolean {
  if (!replay || teamIds.length === 0) return false;
  return teamIds.every((teamId) => replayTeam(replay, teamId) != null);
}

/** Wie `buildArenaAufstellungBeide`: `{ ...gast, ...heim }`. */
export function replayAufstellungBeide(replay: ArenaReplayDisziplin, heimTeamId: string, gastTeamId: string): ArenaAufstellung {
  return { ...(replayTeam(replay, gastTeamId)?.aufstellung ?? {}), ...(replayTeam(replay, heimTeamId)?.aufstellung ?? {}) };
}

/**
 * Wie `buildArenaStrategieBeide` fuer die gebuchte Disziplin, ueber eine bestehende Karte gelegt: der
 * Eintrag der gebuchten Disziplin kommt aus der Ablage (oder faellt weg, wenn beide neutral waren),
 * Eintraege anderer Disziplinen bleiben. Ergebnis `null`, wenn danach nichts uebrig ist (wie im Original).
 */
export function replayStrategieBeide(
  replay: ArenaReplayDisziplin,
  heimTeamId: string,
  gastTeamId: string,
  bestehend: ArenaStrategieByDisciplineId | null | undefined,
): ArenaStrategieByDisciplineId | null {
  const heim = replayTeam(replay, heimTeamId)?.strategie ?? null;
  const gast = replayTeam(replay, gastTeamId)?.strategie ?? null;
  const karte: ArenaStrategieByDisciplineId = { ...(bestehend ?? {}) };
  delete karte[replay.disciplineId];
  if (heim != null || gast != null) karte[replay.disciplineId] = [heim, gast];
  return Object.keys(karte).length > 0 ? karte : null;
}

/** Nur die Gruppe (Fixture-Paar oder Pod), in der `teamId` spielt — das, was die Arena fuer das eigene Spiel braucht. */
export function replayFuerTeam(replay: ArenaReplayDisziplin, teamId: string): ArenaReplayDisziplin | null {
  const gruppe = replay.gruppen.find((g) => g.includes(teamId));
  if (!gruppe || !replayDeckt(replay, gruppe)) return null;
  return {
    ...replay,
    gruppen: [gruppe],
    teams: Object.fromEntries(gruppe.map((id) => [id, replay.teams[id]!])),
  };
}

/** Namen der im gebuchten Lauf verletzt angetretenen Spieler (Marke im Motor, reine Anzeige). */
export function replayVerletzteNamen(replay: ArenaReplayDisziplin, teamIds: readonly string[]): string[] {
  return teamIds.flatMap((teamId) => (replayTeam(replay, teamId)?.kader ?? []).filter((s) => s.verletzt).map((s) => s.n));
}

/** Bedarfsgerecht: Pod-Kader/-Aufstellungen positionsgleich zu `teamIds` (wie `bereite*PodsVor`). */
export function replayPodKader(replay: ArenaReplayDisziplin, teamIds: readonly string[]): ArenaSpieler[][] {
  return teamIds.map((teamId) => replayTeam(replay, teamId)?.kader ?? []);
}

export function replayPodAufstellung(replay: ArenaReplayDisziplin, teamIds: readonly string[]): ArenaAufstellung[] {
  return teamIds.map((teamId) => replayTeam(replay, teamId)?.aufstellung ?? {});
}

/**
 * Wie sich das GEZEIGTE Spiel zur Buchung verhaelt (Endtafel des HUD):
 *  - `null`: Live-Lauf vor bzw. waehrend der Buchung — er IST das gebuchte Spiel.
 *  - `"gebucht"`: Replay mit den abgelegten Eingaben — bit-genau das gebuchte Spiel.
 *  - `"heute"`: Replay einer gebuchten Seite OHNE abgelegte Eingaben — gerechnet auf dem heutigen Spielstand,
 *    kann vom gebuchten Ergebnis abweichen; die Endtafel sagt das, statt das gebuchte E1 daneben zu stellen.
 */
export type ArenaWiedergabe = "gebucht" | "heute" | null;

export function wiedergabeFuer(zustand: ArenaReplayZustand | null | undefined): ArenaWiedergabe {
  if (!zustand || zustand.status === "laedt") return null;
  return zustand.status === "da" ? "gebucht" : "heute";
}
