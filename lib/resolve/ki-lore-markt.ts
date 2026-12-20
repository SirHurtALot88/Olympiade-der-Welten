/**
 * REGEL KI_LORE_MARKT (20.12.): die KI kauft und verkauft nach der Lore ihres Teams. Anlass (Chris 20.12.): der Draft pickt jetzt nach Lore (`kiDraftLore`), aber im Fenster verkauften Silver Soldiers Roboter und kauften einen Fisch, Peaches verkauften einen Voidborn. Wirkt auf Verkauf (Passung zaehlt im Kosten-Nutzen mit, Deckel), Merkliste und Kaeufer-Gebot (Story-Zusatz auch ohne Draft-Saat) und die automatische Sichtung des Chefscouts (Reihenfolge). Staerke zaehlt weiter; Preis- und Erloesrechnung bleiben unberuehrt. Doku `docs/regeln/ki-draft-story.md`, Abschnitt Markt.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiLoreMarkt`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_LORE_MARKT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiLoreMarkt = "alt" | "neu";

export type KiLoreMarktWechsel = RegelWechsel<KiLoreMarkt>;

export type KiLoreMarktStempel = RegelStempel<KiLoreMarkt>;

export const KI_LORE_MARKT_VORGABE: KiLoreMarkt = "neu";

const kern = definiereRegelStempel<KiLoreMarkt>({
  feld: "kiLoreMarkt",
  envName: "OLY_KI_LORE_MARKT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_LORE_MARKT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiLoreMarktSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiLoreMarktStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiLoreMarkt = kiLoreMarktSchalter()): KiLoreMarktStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiLoreMarkt`. Rein und idempotent. */
export function stempleKiLoreMarkt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiLoreMarktFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiLoreMarkt {
  return kern.fuer(gameState, matchdayId);
}
