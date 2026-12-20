/**
 * VEREINSLOS_ABLOESE (20.12., Stempel `vereinslosAbloese`, Doku `docs/regeln/vereinslos-abloese.md`): was ein Spieler OHNE Verein als Ablöse kostet.
 *
 * Chris 20.12.: Eine Ablöse entsteht nur, weil man jemanden aus einem Vertrag herauskauft. Wer keinen Verein hat (Pool, Vertragsende), kostet
 * keine Ablöse, nur sein Handgeld (`handgeldFuerKauf`). Im Draft ist das anders: dort kostet jeder Pick seinen Marktwert (Festkonditionen).
 *
 * EINE Frage für Kaufweg (Mensch und KI, Vorschau und Buchung), Markt-Anzeige und KI-Vorschau: `vereinslosAbloeseFrei`. Reine Funktionen ohne IO.
 * Gelistete Spieler fremder Teams (Transferliste) haben einen Verein und bleiben beim Richtpreis; sie fragen diese Funktion nie.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ligaDraftLaeuft } from "@/lib/draft/liga-draft-modell";
import { vereinslosAbloeseFuer } from "@/lib/resolve/vereinslos-abloese";
import { isSeasonOneDraftBuySource } from "@/lib/season/transfer-season-policy";

export type VereinslosKaufKontext = {
  /** Draft-Pick (Festkonditionen): bleibt beim Marktwert. */
  draftFestkonditionen?: boolean | null;
  /** Quelle des Kaufs; die Saison-1-Draft-Quellen (`SEASON_ONE_DRAFT_BUY_SOURCES`) zählen in Saison 1 als Draft. */
  transferSource?: string | null;
};

/**
 * Kostet ein Vereinsloser jetzt keine Ablöse? Wahr nur mit Stempel `neu`, außerhalb des Drafts (Festkonditionen, Saison-1-Draft-Quellen,
 * laufender Liga-Draft). Die Anzeige ohne Kaufweg (Markt-Liste) fragt ohne Kontext und liest damit den Zustand „Draft läuft“ aus dem Spielstand.
 */
export function vereinslosAbloeseFrei(gameState: GameState | null | undefined, kontext: VereinslosKaufKontext = {}): boolean {
  if (!gameState?.seasonState) return false;
  if (vereinslosAbloeseFuer(gameState) !== "neu") return false;
  if (kontext.draftFestkonditionen === true) return false;
  if (gameState.season?.id === "season-1" && isSeasonOneDraftBuySource(kontext.transferSource)) return false;
  if (ligaDraftLaeuft(gameState)) return false;
  return true;
}

/** Der Kaufpreis (Ablöse ohne Handgeld) eines Vereinslosen: 0 oder sein Marktwert. `null`, wo der Marktwert fehlt. */
export function vereinslosKaufpreis(gameState: GameState | null | undefined, marktwert: number | null | undefined, kontext: VereinslosKaufKontext = {}): number | null {
  if (marktwert == null || !Number.isFinite(marktwert)) return null;
  return vereinslosAbloeseFrei(gameState, kontext) ? 0 : marktwert;
}
