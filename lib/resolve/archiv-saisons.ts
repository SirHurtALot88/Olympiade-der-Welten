/**
 * REGEL ARCHIV_SAISONS (19.12., Scheibe AR1 des Transfer-Gesamtkonzepts): abgeschlossene Saisons liegen je Saison in einer eigenen
 * gepackten Zeile (`season_archiv`) statt im Hauptspielstand, nur bei Bedarf geladen, alle Stats unveraendert (Chris 18.12.: "abgeschlossene
 * Saisons sauber und platzsparend speichern"). Der Stempel entscheidet nur, wie GESCHRIEBEN wird ("neu" lagert aus, "alt" holt zurueck);
 * Lesen versteht beides. Mechanik: `lib/persistence/saison-archiv.ts`, Regel: `docs/regeln/archiv-saisons.md`. Gilt in jedem Spielmodus.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.archivSaisons`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ARCHIV` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ArchivSaisons = "alt" | "neu";

export type ArchivSaisonsWechsel = RegelWechsel<ArchivSaisons>;

export type ArchivSaisonsStempel = RegelStempel<ArchivSaisons>;

export const ARCHIV_SAISONS_VORGABE: ArchivSaisons = "neu";

const kern = definiereRegelStempel<ArchivSaisons>({
  feld: "archivSaisons",
  envName: "OLY_ARCHIV",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ARCHIV_SAISONS_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const archivSaisonsSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function archivSaisonsStempelNachLaden(gameState: RegelStempelQuelle, schalter: ArchivSaisons = archivSaisonsSchalter()): ArchivSaisonsStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.archivSaisons`. Rein und idempotent. */
export function stempleArchivSaisons<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function archivSaisonsFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ArchivSaisons {
  return kern.fuer(gameState, matchdayId);
}
