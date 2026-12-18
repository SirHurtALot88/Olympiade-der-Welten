/**
 * REGEL ARENA_START (18.12.): Stadion (Plaetze Steh/Sitz/Loge) und Start-Fanbasis kommen je Team aus `data/source/team-arena-start.json`
 * (`lib/arena/arena-start-tabelle.ts`) statt aus der Wuerfel-Formel; die Formel bleibt als Rueckfall (Team ohne Eintrag, Rueckweg `alt`).
 *
 * ANLASS, Chris am 18.12. (Einnahmen-Konzept, Teil A), sinngemaess: Stadion getrennt von der Fanbasis; Traditionsteams (Mavericks, Golden Gladiators,
 * Dynastie) groesser als ihre Fans fuellen; Hostile Takeover mit grossem Stadion und kaum Fans; Black Panthers als Elite (beliebter); Royal Court
 * mit Adelslogen und mehr Zusatzeinnahmen: „Das kannst du auf jeden Fall so umsetzen.“ Doku: `docs/design/arena-start-18-12.md`.
 *
 * NUR NEUE SPIELE: der Arena-Stand (Plaetze, Fanbasis) entsteht einmal beim ersten Zugriff und steht dann im Spielstand. Ein laufender Spielstand hat
 * seine Stadien schon gebaut; sein Stempel bleibt bis zum Saisonwechsel "alt" (`neuErstAbSaisonwechsel`), und wo ein Stand schon gespeichert ist,
 * aendert die Regel nichts. Gilt fuer alle Teams der Tabelle (40; im 32er-Spiel die 32 vorhandenen), unabhaengig von der Ligazuordnung im Code.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.arenaStart`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ARENA_START` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "aus-sofort" | "alt-sofort"       Notbremse: wie "alt" (die Regel wirkt nur beim Anlegen eines Arena-Stands, also ohnehin nur nach vorn)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ArenaStart = "alt" | "neu";

export type ArenaStartWechsel = RegelWechsel<ArenaStart>;

export type ArenaStartStempel = RegelStempel<ArenaStart>;

export const ARENA_START_VORGABE: ArenaStart = "neu";

const kern = definiereRegelStempel<ArenaStart>({
  feld: "arenaStart",
  envName: "OLY_ARENA_START",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ARENA_START_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  neuErstAbSaisonwechsel: true,
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const arenaStartSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function arenaStartStempelNachLaden(gameState: RegelStempelQuelle, schalter: ArenaStart = arenaStartSchalter()): ArenaStartStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.arenaStart`. Rein und idempotent. */
export function stempleArenaStart<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function arenaStartFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ArenaStart {
  return kern.fuer(gameState, matchdayId);
}

/** Soll der Start-Arena-Stand eines Teams aus der Tabelle kommen? Stempel „neu“ (nur neue Spiele); sonst die alte Formel. */
export function arenaStartTabelleFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return arenaStartFuer(gameState, matchdayId) === "neu";
}
