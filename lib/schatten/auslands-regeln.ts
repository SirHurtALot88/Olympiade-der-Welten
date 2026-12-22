/** Wie viel und wie mutig die Auslandsklubs um unsere Spieler bieten: je Spielstand (Stempel `kiDirektAusland`), Zahlen in `schatten-parameter.ts`. */
import type { GameState } from "@/lib/data/olyDataTypes";
import { auslandsAbgabeMindestKader } from "@/lib/market/ki-direkt-ausland";
import { kiDirektAuslandAktivFuer } from "@/lib/resolve/ki-direkt-ausland";
import {
  AUSLAND_KADER_MIN_NACH_VERKAUF,
  AUSLAND_MAX_ANGEBOTE_JE_TEAM,
  AUSLAND_MAX_VERKAUF_JE_TEAM,
  AUSLAND_MAX_VERKAUF_LIGA,
  AUSLAND_MUT,
  AUSLAND_NUR_BESTE_ANTEIL,
  AUSLAND_VOLUMEN_ANTEIL,
  AUSLAND_WELLE_MAX,
} from "@/lib/schatten/schatten-parameter";

export type AuslandsBietRegeln = {
  welleMax: number;
  verkaufLiga: number;
  volumenAnteil: number;
  verkaufJeTeam: number;
  angeboteJeTeam: number;
  nurBesteAnteil: number;
  kaderMinNachVerkauf: number;
  preisBodenMw: number;
  nachlegenMax: number;
  nachlegenSchritt: number;
};

export function auslandsBietRegeln(gameState: GameState): AuslandsBietRegeln {
  if (!kiDirektAuslandAktivFuer(gameState)) {
    return {
      welleMax: AUSLAND_WELLE_MAX,
      verkaufLiga: AUSLAND_MAX_VERKAUF_LIGA,
      volumenAnteil: AUSLAND_VOLUMEN_ANTEIL,
      verkaufJeTeam: AUSLAND_MAX_VERKAUF_JE_TEAM,
      angeboteJeTeam: AUSLAND_MAX_ANGEBOTE_JE_TEAM,
      nurBesteAnteil: AUSLAND_NUR_BESTE_ANTEIL,
      kaderMinNachVerkauf: AUSLAND_KADER_MIN_NACH_VERKAUF,
      preisBodenMw: 0,
      nachlegenMax: 0,
      nachlegenSchritt: 0,
    };
  }
  return {
    ...AUSLAND_MUT,
    verkaufLiga: Number.POSITIVE_INFINITY,
    volumenAnteil: Number.POSITIVE_INFINITY,
    kaderMinNachVerkauf: auslandsAbgabeMindestKader(gameState) ?? AUSLAND_KADER_MIN_NACH_VERKAUF,
  };
}
