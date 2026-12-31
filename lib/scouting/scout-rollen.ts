/**
 * KAMPFROLLE FÜR DIE SUCHE (Scouting-Aufträge, 13.12.): die Rolle eines Spielers ist öffentlich sichtbar, deshalb darf ein Auftrag danach
 * suchen (Bereich „Rolle“). Quelle ist dieselbe Datei wie im Motor (`data/generated/kampfrollen.json`, TDM-Benchmark P2), keine zweite Liste.
 *
 * - Steht der Spieler in der Datei, gilt dort seine Kampfart.
 * - Nachgetragene Figuren (Schlüssel "nachtrag", 30.12.) zählen nur mit `nachtrag` (Stempel kampfartNachtrag), eigene (Player.kampfart) immer.
 * - Steht er nicht drin, gilt wie im Motor das alte Raten: Heiler-Tag = Heiler, sonst Nahkampf.
 * - HEILEN heißt: eine der Unterklassen Cleric, Healer, Shaman, Druid (die Tags geben die Heilung, das Bild die Kampfart; Chris, 13.12.).
 *   Wer nach „Heiler“ sucht, bekommt reine Heiler UND Mischrollen, die heilen.
 */
import kampfrollenJson from "@/data/generated/kampfrollen.json";
import type { Player, ScoutRolle } from "@/lib/data/olyDataTypes";

export const SCOUT_ROLLEN: readonly ScoutRolle[] = ["nahkampf", "fernkampf", "magie", "heiler", "assassine"];

const HEILER_TAGS = new Set(["cleric", "healer", "shaman", "druid"]);

const TABELLE = (kampfrollenJson as { figuren: Record<string, { rolle: string }> }).figuren;

const KORREKTUR = (kampfrollenJson as unknown as { korrektur?: Record<string, string[]> }).korrektur ?? {};

const NACHTRAG = (kampfrollenJson as { nachtrag?: Record<string, { rolle: string }> }).nachtrag ?? {};

export function istScoutRolle(wert: unknown): wert is ScoutRolle {
  return typeof wert === "string" && (SCOUT_ROLLEN as readonly string[]).includes(wert);
}

export function spielerHeilt(player: Pick<Player, "subclasses">): boolean {
  return (player.subclasses ?? []).some((tag) => HEILER_TAGS.has(String(tag).trim().toLowerCase()));
}

/** Die Kampfrolle eines Spielers (Datei, sonst altes Raten). */
export function scoutRolleVon(player: Pick<Player, "name" | "subclasses" | "kampfart">, nachtrag = false, waffen = false): ScoutRolle {
  const eintrag = (waffen ? KORREKTUR[player.name]?.[0] : undefined) ?? TABELLE[player.name]?.rolle ?? player.kampfart?.rolle ?? (nachtrag ? NACHTRAG[player.name]?.rolle : undefined);
  if (istScoutRolle(eintrag)) return eintrag;
  return spielerHeilt(player) ? "heiler" : "nahkampf";
}

/** Trifft der Spieler die gesuchte Rolle? „Heiler“ trifft auch jeden, der heilt (Mischrolle). */
export function spielerHatScoutRolle(player: Pick<Player, "name" | "subclasses" | "kampfart">, gesucht: ScoutRolle, nachtrag = false, waffen = false): boolean {
  if (gesucht === "heiler") return scoutRolleVon(player, nachtrag, waffen) === "heiler" || spielerHeilt(player);
  return scoutRolleVon(player, nachtrag, waffen) === gesucht;
}
