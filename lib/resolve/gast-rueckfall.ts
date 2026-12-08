/**
 * GAST-RUECKFALL SYMMETRISCH (07.12., Chris: „ja korrigieren“; Befund docs/design/sonden-gast-symmetrie-07-12.md).
 *
 * Traegt eine Seite fuer eine Disziplin GAR KEINEN Eintrag in der Aufstellung (`place`), stellt der Motor eine Ersatzaufstellung.
 * Bis heute war die ungleich: die Heimseite nahm ihre besten n nach Disziplinwert (`[...SQUAD].sort(d[disz]).slice(0,n)`), die
 * Gastseite die ersten n ihres Kader-Arrays (`OPP.slice(0,n)`). Neu ("neu") nehmen beide Seiten ihre besten n nach derselben
 * Sortierung (`gastRueckfallReihe` in arena-engine/51-01). Fuenf Stellen im Motor: bauFeldspiel (30-08), bauBuehne (40-21),
 * build/Kampf (51-01), bauSpurt (63-02), tdmDuellRoster (82-02). Eine gesetzte Aufstellung bleibt unberuehrt.
 *
 * Greift in echten Spieltagen, wenn ein Team fuer eine Disziplin keinen Entwurfseintrag hat (kein Entwurf, unvollstaendiger
 * Entwurf, alle Eintraege verletzungsgesperrt). Am Live-Abbild vom 07.12. gemessen: in zwei von sechs Spielstaenden kommt das vor
 * (3 von 640 bzw. 2 von 256 Team-Disziplinen). Deshalb ein Stempel: neues Spiel ab Saison 1, laufender Spielstand erst ab dem
 * naechsten Saisonwechsel (`neuErstAbSaisonwechsel`), gebuchte Spieltage behalten ihre Regel.
 *
 * UMSCHLAG: nur der Rueckweg reist mit (`formatByDisciplineId.gastRueckfall = "alt"`); ohne Feld rechnet der Motor "neu". So
 * bleiben Umschlag und Eingabe-Hash unter der neuen Regel Zeichen fuer Zeichen die alten, und jede Sonde ohne Umschlag misst
 * symmetrisch. Messhebel im Motor: `window.__arena.gastRueckfall("alt"|"neu"|null)`.
 *
 * BEKANNTE GRENZE (wie bei allen Stempeln): Die Live-Wiedergabe im Host liest den Umschlag des AKTUELLEN Spieltags
 * (`arenaFormatByDisciplineId(..., "alle")`). Ein mitten in der Saison gesetzter Rueckweg wirkt dort also auch auf die Wiedergabe
 * eines frueher unter "neu" gebuchten Spieltags, aber nur, wenn dessen Gastseite keinen Aufstellungseintrag hatte.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.gastRueckfall`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_GAST_RUECKFALL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel (Gast = erste n im Array)
 *   "aus-sofort" | "alt-sofort"       wie "alt" (Notbremsen-Wort; der Rueckweg wirkt ohnehin schon ab dem naechsten Spieltag)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GastRueckfall = "alt" | "neu";

export type GastRueckfallWechsel = RegelWechsel<GastRueckfall>;

export type GastRueckfallStempel = RegelStempel<GastRueckfall>;

export const GAST_RUECKFALL_VORGABE: GastRueckfall = "neu";

const kern = definiereRegelStempel<GastRueckfall>({
  feld: "gastRueckfall",
  envName: "OLY_GAST_RUECKFALL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GAST_RUECKFALL_VORGABE,
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster).
  neuErstAbSaisonwechsel: true,
  // Notbremsen-Wort wie bei ruhm-regel: "aus-sofort"/"alt-sofort" duerfen nie als "neu" gelesen werden (Review 07.12.). Wirkung wie "alt":
  // ab dem naechsten gewerteten Spieltag; gebuchte Spieltage behalten ihre Regel.
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  // IN JEDEM SPIELMODUS STEMPELN (wie transfer-bilanz und bauzeit; Fix 07.12., CI-Fund arena-fluss-training-buchungsweg):
  // Umschlag und Eingabe-Hash (`gastRueckfallUmschlag`, lib/battle/arena-eingabe-hash.ts) lesen die Regel in jedem Modus,
  // fuer JEDE Disziplin. Ein nie gestempelter Spielstand leitet den Wert aus den gewerteten Spieltagen ab: vor dem ersten
  // gewerteten Spieltag "neu", danach "alt" (`neuErstAbSaisonwechsel`, gelesen als Spielstand von vor der Regel). Ohne Stempel
  // kippte so die Regel fuer den LAUFENDEN Spieltag, sobald dessen D1 gebucht war: der D2-Vorlauf lief mit "neu", die Buchung
  // rechnete "alt" (gezeigt != gebucht, Eingabe-Hash bricht). Mit Stempel in jedem Modus schreibt die Buchung (die vor dem
  // Werten stempelt) den Wert fest, den der Vorlauf gelesen hat.
  nurBattle: false,
});

/** Umschlag-Teil fuer den Motor: nur der Rueckweg "alt" reist mit, sonst nichts (Umschlag und Hash bleiben unveraendert). */
export function gastRueckfallUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { gastRueckfall?: "alt" } {
  return gastRueckfallFuer(gameState, matchdayId) === "alt" ? { gastRueckfall: "alt" } : {};
}

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gastRueckfallSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function gastRueckfallStempelNachLaden(gameState: RegelStempelQuelle, schalter: GastRueckfall = gastRueckfallSchalter()): GastRueckfallStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.gastRueckfall`. Rein und idempotent. */
export function stempleGastRueckfall<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function gastRueckfallFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GastRueckfall {
  return kern.fuer(gameState, matchdayId);
}
