/**
 * REGEL PERSOENLICHKEITS_REGEL (16.12., Konzept docs/design/persoenlichkeitswerte-16-12.md, PR #2370, Scheibe P1/P2).
 *
 * ANLASS, Chris am 16.12.: versteckte Persoenlichkeitswerte aus Attributen, Unterklassen und Traits (`lib/persoenlichkeit/persoenlichkeit-kern.ts`);
 * „Fuehrung koennte man mit einarbeiten in die Auswahl vom Team-Captain“. Die Werte selbst sind reine Rechnung und brauchen keine Regel;
 * der Stempel haengt an allem, was die WERTUNG bewegt. Heute: die Kapitaenswahl (`kapitaensVorschlag`, Mensch-Vorschlag und KI) liest
 * Fuehrung und Teamgeist. Spaetere Scheiben (Schiri/Dreck, Kontakt, Beziehungen) haengen sich an denselben Stempel.
 *
 *   "neu"  Fuehrung (und halb Teamgeist) zaehlt in der Wahl des Kapitaens
 *   "alt"  Wahl wie bisher, nur aus den acht Kapitaens-Wirkungen
 *
 * Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem naechsten Saisonwechsel (`neuErstAbSaisonwechsel`, der Kapitaen ist ohnehin je Saison
 * fest ernannt). Rueckweg `OLY_PERSOENLICHKEIT=alt`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.persoenlichkeitsRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_PERSOENLICHKEIT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     wieder die alte Regel (ab dem naechsten gewerteten Spieltag)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type PersoenlichkeitsRegel = "alt" | "neu";

export type PersoenlichkeitsRegelWechsel = RegelWechsel<PersoenlichkeitsRegel>;

export type PersoenlichkeitsRegelStempel = RegelStempel<PersoenlichkeitsRegel>;

export const PERSOENLICHKEITS_REGEL_VORGABE: PersoenlichkeitsRegel = "neu";

const kern = definiereRegelStempel<PersoenlichkeitsRegel>({
  feld: "persoenlichkeitsRegel",
  envName: "OLY_PERSOENLICHKEIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: PERSOENLICHKEITS_REGEL_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const persoenlichkeitsRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function persoenlichkeitsRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: PersoenlichkeitsRegel = persoenlichkeitsRegelSchalter()): PersoenlichkeitsRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.persoenlichkeitsRegel`. Rein und idempotent. */
export function stemplePersoenlichkeitsRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function persoenlichkeitsRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): PersoenlichkeitsRegel {
  return kern.fuer(gameState, matchdayId);
}
