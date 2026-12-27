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
  const satz =
    ende === "gehalten"
      ? `Du hast Wort gehalten. Das tut ${wer} gut.`
      : ende === "gebrochen"
        ? `Die Zusage an ${wer} ist nicht erfüllt worden. Das drückt die Stimmung.`
        : `Die Zusage an ${wer} ist nicht mehr zu erfüllen${grund ? ` (${grund})` : ""}. Es kostet dich nichts.`;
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
  };
  return mitEreignisBuch(gameState, [...ereignisEintraege(gameState), bericht]);
}
