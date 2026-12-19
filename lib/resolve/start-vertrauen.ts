/**
 * REGEL START_VERTRAUEN (18.12.): in Saison 1 starten ALLE Teams mit Vorstandsvertrauen 5 (neutral), nicht mit dem Wert aus der Team-Tabelle.
 *
 * ANLASS, Chris am 18.12., wörtlich: „ok revidieren dann hatte ich das falsch verstanden - alle starten mit 5“. Befund: seit dem 22.11. („ja S1 auch mit
 * Vertrauen aus Identität, nicht 100 %“, `docs/design/budget-gespraech-s1-22-11.md`) startete jedes Team mit `TeamIdentity.boardConfidence` (1,7 bis 9,0);
 * die Mayhem Mavericks hatten 3,0, der Vorstand gab 80 % frei und 134 C blieben gesperrt. Mit 5 gibt der Vorstand allen in Saison 1 zunächst 90 % frei.
 * Die Topf- und Quoten-Regeln bleiben, nur der Startwert ändert sich. Das Vertrauen aus der Tabelle bleibt als Charakterzug der KI erhalten.
 * Doku: `docs/design/start-vertrauen-18-12.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.startVertrauen`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_START_VERTRAUEN` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StartVertrauen = "alt" | "neu";

export type StartVertrauenWechsel = RegelWechsel<StartVertrauen>;

export type StartVertrauenStempel = RegelStempel<StartVertrauen>;

export const START_VERTRAUEN_VORGABE: StartVertrauen = "neu";

const kern = definiereRegelStempel<StartVertrauen>({
  feld: "startVertrauen",
  envName: "OLY_START_VERTRAUEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: START_VERTRAUEN_VORGABE,
  neuErstAbSaisonwechsel: true,
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const startVertrauenSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function startVertrauenStempelNachLaden(gameState: RegelStempelQuelle, schalter: StartVertrauen = startVertrauenSchalter()): StartVertrauenStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.startVertrauen`. Rein und idempotent. */
export function stempleStartVertrauen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function startVertrauenFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): StartVertrauen {
  return kern.fuer(gameState, matchdayId);
}

/** Starten in Saison 1 alle Teams mit Vertrauen 5? Stempel „neu“; ein laufender Spielstand behält sein Startvertrauen (die Regel gilt nur in Saison 1). */
export function startVertrauenNeutralFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return startVertrauenFuer(gameState, matchdayId) === "neu";
}
