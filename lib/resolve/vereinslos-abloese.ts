/**
 * REGEL VEREINSLOS_ABLOESE (20.12., Doku `docs/regeln/vereinslos-abloese.md`).
 *
 * Chris 20.12.: „Ein ablösefreier Spieler kann ja gar kein Geld kosten. Auf dem Transfermarkt kostet er nur seinen Marktwert beim Draft. Alle, die
 * dann noch übrig sind, kosten keinen Marktwert, weil die kein Team haben. Du kaufst Leute aus einem Vertrag raus, deshalb entsteht überhaupt eine
 * Ablöse.“ Neu: wer keinen Verein hat (Pool, Vertragsende), kostet 0 Ablöse und nur sein Handgeld; im Draft (Festkonditionen, Saison-1-Quellen)
 * und für gelistete Spieler fremder Teams bleibt es beim Preis wie bisher. Die Frage `vereinslosAbloeseFrei` steht in `lib/market/vereinslos-kaufpreis.ts`.
 * Gilt für neue Spiele ab Saison 1, für laufende Spielstände ab dem nächsten Saisonwechsel (`neuErstAbSaisonwechsel`).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.vereinslosAbloese`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_VEREINSLOS_ABLOESE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     Rueckweg: Vereinslose kosten wieder ihren Marktwert als Kaufpreis
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VereinslosAbloese = "alt" | "neu";

export type VereinslosAbloeseWechsel = RegelWechsel<VereinslosAbloese>;

export type VereinslosAbloeseStempel = RegelStempel<VereinslosAbloese>;

export const VEREINSLOS_ABLOESE_VORGABE: VereinslosAbloese = "neu";

const kern = definiereRegelStempel<VereinslosAbloese>({
  feld: "vereinslosAbloese",
  envName: "OLY_VEREINSLOS_ABLOESE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VEREINSLOS_ABLOESE_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vereinslosAbloeseSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function vereinslosAbloeseStempelNachLaden(gameState: RegelStempelQuelle, schalter: VereinslosAbloese = vereinslosAbloeseSchalter()): VereinslosAbloeseStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vereinslosAbloese`. Rein und idempotent. */
export function stempleVereinslosAbloese<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function vereinslosAbloeseFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VereinslosAbloese {
  return kern.fuer(gameState, matchdayId);
}
