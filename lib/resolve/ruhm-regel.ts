/**
 * RUHM-REGEL 2 (05.12., docs/design/ruhm-regel-2-bau-05-12.md; Konzept docs/design/ruhm-truhen-rework-konzept-02-12.md).
 *
 * Chris, 05.12.: „bau das Ruhm-Mockup, Gold-Sperre streichen“; 02.12.: Antritt 3, ab dem naechsten Spieltag, Truhen nur fuer Ruhm, Episches ab sofort.
 * "neu" = Regel 2: Antritt +3 je Spieltag, +1 fuer einen geschlagenen Favoriten, keine Gold-Sperre, Gutscheine je Liga (Platz 1 Gold, 2 und 3 Eisen,
 * dazu drei Ueberflieger mit Eisen), Award-Eisentruhe, Sponsortermin-Wahl, Aufwerten mit Teilen, epische Funde. "alt" = Ausruestung Phase 1a.
 * Die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.ruhmRegel`); gebuchte Spieltage behalten ihren Wert.
 * Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt laufende Staende nach: ab dem naechsten gewerteten Spieltag, ohne Grenze.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts). Jeder Rechenweg fragt `ruhmRegelFuer` bzw. `ruhmRegel2Aktiv`,
 * nie die Variable. Die Regel beruehrt die Wertung nicht: Ruhm ist Besitz (`gameState.ausruestung`), kein Punkt.
 *
 * SCHALTER `OLY_RUHM_REGEL` (nur Server, compose + `.env`):
 *   nicht gesetzt | "neu" | "an"      Regel 2 (Standard)
 *   "alt" | "aus" | "0" | "false"     Rueckweg: ab dem naechsten gewerteten Spieltag wieder Phase 1a
 *   "aus-sofort"                      Notbremse: sofort alte Quellen, auch fuer den laufenden Spieltag; Besitz im Spielstand bleibt
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type RuhmRegel = "alt" | "neu";

export type RuhmRegelWechsel = RegelWechsel<RuhmRegel>;

export type RuhmRegelStempel = RegelStempel<RuhmRegel>;

export const RUHM_REGEL_VORGABE: RuhmRegel = "neu";

const kern = definiereRegelStempel<RuhmRegel>({
  feld: "ruhmRegel",
  envName: "OLY_RUHM_REGEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: RUHM_REGEL_VORGABE,
  zusatzAltWoerter: ["aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ruhmRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function ruhmRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: RuhmRegel = ruhmRegelSchalter()): RuhmRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.ruhmRegel`. Rein und idempotent. */
export function stempleRuhmRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Notbremse: `aus-sofort` schaltet jede Abfrage ab (ohne Stempel, ohne Wechsel). */
export function ruhmRegelNotbremse(env: Record<string, string | undefined> = process.env): boolean {
  return (env.OLY_RUHM_REGEL ?? "").trim().toLowerCase() === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function ruhmRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null, env: Record<string, string | undefined> = process.env): RuhmRegel {
  if (ruhmRegelNotbremse(env)) return "alt";
  return kern.fuer(gameState, matchdayId);
}

/** Gilt am Spieltag `matchdayId` (leer = am naechsten noch nicht gewerteten) Regel 2? Die Frage aller Buchungen, Truhen und der Seite. */
export function ruhmRegel2Aktiv(gameState: RegelStempelQuelle, matchdayId?: string | null, env: Record<string, string | undefined> = process.env): boolean {
  if (ruhmRegelNotbremse(env)) return false;
  let tag = matchdayId ?? null;
  if (!tag) {
    const ids = gameState?.season?.matchdayIds ?? [];
    const gebucht = new Set((gameState?.seasonState?.matchdayResults ?? []).map((r) => r.matchdayId));
    tag = ids.find((id) => !gebucht.has(id)) ?? null;
  }
  return ruhmRegelFuer(gameState, tag, env) === "neu";
}
