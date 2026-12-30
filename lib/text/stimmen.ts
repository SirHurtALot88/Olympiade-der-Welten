/**
 * STIMMEN (30.12., docs/regeln/textbausteine.md): aus den Wesenszuegen, wie ein Spieler redet (Stimme) und wie er sich etwas sagen laesst
 * (Haltung). Nur fuer die Wahl von Texten.
 */
import type { Player } from "@/lib/data/olyDataTypes";

export type Stimme = "hitzkopf" | "rechner" | "soeldner" | "treuer" | "stiller" | "star";
export type TextHaltung = "einsichtig" | "normal" | "stur";

/** Doppelt genannte Zuege zaehlen doppelt: sie praegen die Stimme staerker. */
const ZUEGE: Record<Stimme, string[]> = {
  hitzkopf: ["feisty", "firedup", "vindictive", "cruel", "renegade", "fearless"],
  rechner: ["coldblooded", "manipulative", "devious", "cool", "resourceful", "obsessive", "disciplined"],
  soeldner: ["mercenary", "mercenary", "gambler", "ambitious", "flexible"],
  treuer: ["loyal", "loyal", "caring", "altruistic", "fair", "motivated", "diligent"],
  stiller: ["timid", "timid", "fainthearted", "paranoid", "lazy", "relaxed"],
  star: ["diva", "diva", "egomaniac", "egomaniac", "sexy", "fanfavorite", "scandalous", "eloquent"],
};
const STUR = ["renegade", "diva", "egomaniac", "vindictive", "obsessive", "feisty", "cruel"];
const EINSICHTIG = ["fair", "disciplined", "caring", "altruistic", "timid", "fainthearted", "diligent", "relaxed"];

export const STIMMEN = Object.keys(ZUEGE) as Stimme[];

function zuegeVon(player: Pick<Player, "traitsPositive" | "traitsNegative">): Set<string> {
  return new Set([...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map((t) => String(t).toLowerCase().replace(/[^a-z]/g, "")));
}

/** Die Stimme mit den meisten passenden Zuegen; ohne Treffer und bei Gleichstand entscheidet `saat`. */
export function stimmeVon(player: Pick<Player, "traitsPositive" | "traitsNegative">, saat = 0): Stimme {
  const z = zuegeVon(player);
  const punkte = STIMMEN.map((s) => ZUEGE[s].filter((x) => z.has(x)).length);
  const beste = STIMMEN.filter((_, i) => punkte[i] === Math.max(...punkte));
  return beste[saat % beste.length]!;
}

export function haltungVon(player: Pick<Player, "traitsPositive" | "traitsNegative">): TextHaltung {
  const z = zuegeVon(player);
  const d = STUR.filter((x) => z.has(x)).length - EINSICHTIG.filter((x) => z.has(x)).length;
  return d > 0 ? "stur" : d < 0 ? "einsichtig" : "normal";
}
