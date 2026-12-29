/**
 * REGEL ABSTIEGS_KLAUSEL (29.12.). Doku: `docs/regeln/abstiegsklausel.md`.
 *
 * Chris 29.12.: „dann würden auf jeden Fall solche Abstiegsklauseln helfen, wenn die Gehälter reduziert werden, wenn man absteigt."
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.abstiegsKlausel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ABSTIEGSKLAUSEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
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

type Stempelbar = Pick<GameState, "seasonState" | "season"> & { rosters?: GameState["rosters"]; scenarioMeta?: { gameMode?: string | null } | null };

/**
 * SAISONWECHSEL und LADE-MIGRATION. Bekommt ein LAUFENDER Spielstand den Stempel zum ersten Mal, bleiben seine heutigen Vertraege ohne
 * Klausel (`abstiegsKlauselAltvertraege`, keine Kaderzeile wird angefasst); sie gilt erst fuer ab jetzt geschlossene. Rein und idempotent.
 */
export function stempleAbstiegsKlausel<T extends Stempelbar>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const erstmals = !gameState.seasonState.abstiegsKlausel;
  const stand = kern.stemple(gameState);
  if (!erstmals || !stand.seasonState.abstiegsKlausel || !stand.rosters?.length) return stand;
  return { ...stand, seasonState: { ...stand.seasonState, abstiegsKlauselAltvertraege: stand.rosters.map((r) => r.id) } };
}

/** NEUES SPIEL: ab Saison 1, jeder Vertrag traegt die Klausel. */
export function stempleAbstiegsKlauselNeuesSpiel<T extends Stempelbar>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne Stempel `alt`: erst Laden oder Anlegen setzt die Klausel in Kraft. */
export function abstiegsKlauselFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AbstiegsKlausel {
  const stempel = (gameState?.seasonState as { abstiegsKlausel?: AbstiegsKlauselStempel | null } | null | undefined)?.abstiegsKlausel;
  return stempel ? kern.fuer(gameState, matchdayId) : "alt";
}
