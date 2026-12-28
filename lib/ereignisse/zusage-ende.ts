/**
 * DAS ENDE EINER ZUSAGE steht kurz im Postfach (27.12., Mechanik-Runde A6): eine Zeile als Bericht, keine Wahl, keine Pflicht.
 * Nur, wenn es etwas zu wissen gibt: gebrochen, entfallen oder gehalten mit Moral. KI-Klubs bekommen nichts.
 * Der Bericht bucht NICHTS (keine `antwort`): die Moral steht schon an der Zusage, sonst zaehlte sie doppelt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import type { EreignisEintrag, EreignisZusage } from "@/lib/ereignisse/typen";

export const ZUSAGE_ENDE_NR = "ZE1";

export type ZusageEnde = "gehalten" | "gebrochen" | "entfallen";

/** Was versprochen war, mit dem Stand: „1 von 3 Einsätzen bis Spieltag 9“. */
export function zusageKurz(z: EreignisZusage): string {
  if (z.gebaeude) return `Trainingszentrum auf Stufe ${z.gebaeude.zielStufe}`;
  if (z.art === "vertrag") return `Vertragsgespräch bis Spieltag ${z.bisSpieltag}`;
  if (z.bedingung === "pause") return `Nicht aufstellen am Spieltag ${z.bisSpieltag}`;
  if (z.kabine) return `Zusage bis Spieltag ${z.bisSpieltag}`;
  const wo = z.disziplinName ? ` in ${z.disziplinName}` : "";
  return `${z.stand} von ${z.einsaetze} ${z.einsaetze === 1 ? "Einsatz" : "Einsätzen"}${wo} bis Spieltag ${z.bisSpieltag}`;
}

const moralText = (punkte: number) => `Moral ${punkte > 0 ? "+" : "−"}${String(Math.abs(punkte)).replace(".", ",")}`;

export function meldeZusageEnde(
  gameState: GameState,
  input: { eintrag: EreignisEintrag; zusage: EreignisZusage; ende: ZusageEnde; punkte: number; spieltag: number; grund?: string },
): GameState {
  const { eintrag, zusage, ende, punkte, spieltag, grund } = input;
  if (ende === "gehalten" && !punkte) return gameState;
  const wer = gameState.players.find((p) => p.id === zusage.spielerId)?.name ?? "Der Spieler";
  const id = `${eintrag.id}:ende`;
  if (ereignisEintraege(gameState).some((e) => e.id === id)) return gameState;
  const titel = ende === "gehalten" ? `Wort gehalten: ${wer}` : ende === "gebrochen" ? `Versprechen gebrochen: ${wer}` : `Zusage entfallen: ${wer}`;
  const was = zusageKurz(zusage);
  const satz =
    ende === "entfallen"
      ? `${was}. Nicht mehr zu erfüllen${grund ? ` (${grund})` : ""}, es kostet dich nichts.`
      : `${was}${punkte ? `, ${moralText(punkte)}` : ""}.`;
  const bericht: EreignisEintrag = {
    id,
    katalogNr: ZUSAGE_ENDE_NR,
    ebene: "spieler",
    absender: "kabine",
    art: "bericht",
    pflicht: false,
    nachtrag: true,
    platz: "nachtrag",
    standardOptionId: null,
    fristSpieltage: null,
    teamId: eintrag.teamId,
    spielerId: zusage.spielerId,
    seasonId: aktuelleSaisonId(gameState),
    spieltag,
    matchdayId: gameState.season.matchdayIds?.[spieltag - 1] ?? gameState.season.matchdayIds?.at(-1) ?? "",
    titel,
    text: [satz],
    ...(punkte ? { ausgangMoral: punkte } : {}),
  };
  return mitEreignisBuch(gameState, [...ereignisEintraege(gameState), bericht]);
}
