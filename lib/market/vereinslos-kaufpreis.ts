/**
 * VEREINSLOS_ABLOESE (20.12., Stempel `vereinslosAbloese`, Doku `docs/regeln/vereinslos-abloese.md`): was ein Spieler OHNE Verein als Ablöse kostet.
 *
 * Chris 20.12.: Eine Ablöse entsteht nur, weil man jemanden aus einem Vertrag herauskauft. Wer keinen Verein hat (Pool, Vertragsende), kostet
 * keine Ablöse, nur sein Handgeld (`handgeldFuerKauf`). Im Draft ist das anders: dort kostet jeder Pick seinen Marktwert (Festkonditionen).
 *
 * EINE Frage für Kaufweg (Mensch und KI, Vorschau und Buchung), Markt-Anzeige und KI-Vorschau: `vereinslosAbloeseFrei`. Reine Funktionen ohne IO.
 * Gelistete Spieler fremder Teams (Transferliste) haben einen Verein und bleiben beim Richtpreis; sie fragen diese Funktion nie.
 */
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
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

/**
 * EINSTAND EINES ABLÖSEFREIEN ZUGANGS (gegen „ablösefrei holen, sofort an den freien Markt verkaufen“): Wer einen Vereinslosen in dieser Saison ablösefrei
 * geholt hat, bekommt bei einem Verkauf an den Markt höchstens das, was er selbst gezahlt hat (Ablöse 0 plus Handgeld). So bleibt der Kreislauf geschlossen,
 * Handel mit Gewinn gibt es nur zwischen echten Käufern (Angebote, Auslands-Angebote mit eigener Kasse). Gilt, solange die Regel `neu` ist, der Eintrag mit
 * Ablöse 0 gebucht wurde (kein Draft-Pick) und der Spieler in der laufenden Saison kam, also bis zum nächsten Saisonwechsel (beide Fenster dieser Saison).
 * Gibt die Obergrenze des Verkaufserlöses in C zurück, sonst `null` (keine Begrenzung).
 */
export function abloesefreiEinstand(gameState: GameState | null | undefined, entry: Pick<RosterEntry, "purchasePrice" | "handgeld" | "joinedSeasonId" | "draftPickS1"> | null | undefined): number | null {
  if (!gameState?.seasonState || !entry) return null;
  if (vereinslosAbloeseFuer(gameState) !== "neu") return null;
  if (entry.draftPickS1 || entry.purchasePrice !== 0) return null;
  if (entry.joinedSeasonId !== gameState.season?.id) return null;
  const hg = entry.handgeld?.betrag;
  return Math.max(0, typeof hg === "number" && Number.isFinite(hg) ? hg : 0);
}
