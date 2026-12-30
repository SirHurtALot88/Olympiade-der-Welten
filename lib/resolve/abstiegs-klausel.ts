/**
 * REGEL ABSTIEGS_KLAUSEL (29.12.). Doku: `docs/regeln/abstiegsklausel.md`.
 *
 * Chris 29.12.: „dann würden auf jeden Fall solche Abstiegsklauseln helfen, wenn die Gehälter reduziert werden, wenn man absteigt."
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.abstiegsKlausel`);
 * gebuchte Spieltage behalten ihren Wert. NUR NEUE SPIELE: laufende Spiele bleiben unveraendert (`nur-neue-spiele.ts`).
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ABSTIEGSKLAUSEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istNeuesSpielMit, stempleNeuesSpielMarke, stempleNurNeueSpiele } from "@/lib/resolve/nur-neue-spiele";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AbstiegsKlausel = "alt" | "neu";

export type AbstiegsKlauselWechsel = RegelWechsel<AbstiegsKlausel>;

export type AbstiegsKlauselStempel = RegelStempel<AbstiegsKlausel>;

export const ABSTIEGS_KLAUSEL_VORGABE: AbstiegsKlausel = "neu";

const kern = definiereRegelStempel<AbstiegsKlausel>({
  feld: "abstiegsKlausel",
  envName: "OLY_ABSTIEGSKLAUSEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ABSTIEGS_KLAUSEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const abstiegsKlauselSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function abstiegsKlauselStempelNachLaden(gameState: RegelStempelQuelle, schalter: AbstiegsKlausel = abstiegsKlauselSchalter()): AbstiegsKlauselStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

type Stempelbar = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

/** SAISONWECHSEL, SPIELTAG und LADEN: nur ein als neu angelegtes Spiel wird fortgeschrieben, ein laufendes bleibt unveraendert. */
export function stempleAbstiegsKlausel<T extends Stempelbar>(gameState: T): T {
  return stempleNurNeueSpiele(gameState, "abstiegsKlausel", kern.stemple);
}

/** NEUES SPIEL: ab Saison 1, jeder Vertrag traegt die Klausel. */
export function stempleAbstiegsKlauselNeuesSpiel<T extends Stempelbar>(gameState: T): T {
  return stempleNeuesSpielMarke(gameState, "abstiegsKlausel", kern.stemple, kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`. */
export function abstiegsKlauselFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AbstiegsKlausel {
  return istNeuesSpielMit(gameState, "abstiegsKlausel") ? kern.fuer(gameState, matchdayId) : "alt";
}
