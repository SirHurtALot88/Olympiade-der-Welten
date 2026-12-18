/**
 * REGEL KI_MINDESTKADER (18.12.): KI-Teams halten einen Mindestkader mit Ersatz.
 *
 * ANLASS (Befund aus PR #2478): KI-Teams P-S, R-L und B-P hatten nur 11 Spieler. An Spieltagen mit 6+5 Plaetzen (Spitzenbedarf 11)
 * fehlt dann jeder Ersatz; bei Sperre oder Verletzung bleibt ein Platz leer. Regel: in der Vorsaison kauft die KI im bestehenden
 * Kauffenster-Weg (`lib/ai/ai-mindestkader-service.ts`) nach, bis Spitzenbedarf + 2 erreicht sind, nur im Budget, nie ueber dem
 * Kadermaximum, nie fuer Menschen-Teams. Verkaufen bleibt unbegrenzt erlaubt (keine Kadergroessen-Bremse).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiMindestkader`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_MINDESTKADER` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiMindestkader = "alt" | "neu";

export type KiMindestkaderWechsel = RegelWechsel<KiMindestkader>;

export type KiMindestkaderStempel = RegelStempel<KiMindestkader>;

export const KI_MINDESTKADER_VORGABE: KiMindestkader = "neu";

const kern = definiereRegelStempel<KiMindestkader>({
  feld: "kiMindestkader",
  envName: "OLY_KI_MINDESTKADER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_MINDESTKADER_VORGABE,
  // Laufender Spielstand: erst ab dem naechsten Saisonwechsel (Regel-Stempel-Muster, CLAUDE.md).
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiMindestkaderSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiMindestkaderStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiMindestkader = kiMindestkaderSchalter()): KiMindestkaderStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiMindestkader`. Rein und idempotent. */
export function stempleKiMindestkader<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiMindestkaderFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiMindestkader {
  return kern.fuer(gameState, matchdayId);
}
