/**
 * REGEL KAPITAEN_FAKTOREN (28.12.). Chris: „in der Anzeige stehen 30% und auf dem Feld kommen 30% an“; auf der Entscheidungskarte
 * gewählt: auch im laufenden Spiel „ab nächstem Spieltag“.
 *
 * `fein` = nachgemessene Kapitäns-Faktoren je Disziplin (`kapitaen-arena-faktoren-gleich.json`, `jeDisziplinFein`), `alt` = Werte vom 16.12.
 * Laufende Spielstände wechseln ab dem ersten noch nicht gebuchten Spieltag; gebuchte behalten ihre Werte.
 * Rückweg `OLY_KAPITAEN_FAKTOREN=alt` (ab dem nächsten Spieltag). Abfrage nur `kapitaenFaktorenFuer`, nie `process.env` im Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle } from "@/lib/resolve/regel-stempel-kern";

export type KapitaenFaktoren = "alt" | "fein";
export type KapitaenFaktorenStempel = RegelStempel<KapitaenFaktoren>;

const kern = definiereRegelStempel<KapitaenFaktoren>({
  feld: "kapitaenFaktoren",
  envName: "OLY_KAPITAEN_FAKTOREN",
  altWert: "alt",
  neuWert: "fein",
  vorgabe: "fein",
});

export const kapitaenFaktorenSchalter = kern.schalter;

export function stempleKapitaenFaktoren<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

export function kapitaenFaktorenFuer(gameState: unknown, matchdayId?: string | null): KapitaenFaktoren {
  return kern.fuer(gameState as RegelStempelQuelle, matchdayId);
}
