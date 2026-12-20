/**
 * REGEL MARKT_PREIS_GLEICH (20.12., Doku `docs/regeln/markt-preis-gleich.md`).
 *
 * Chris 19.12.: Der Marktwert ist grob das, was andere Teams zahlen würden, keine Brackets, keine Vielfachen, keine Arbitrage. Anlass: im
 * Fenster zur Saisonmitte verkaufte die KI zu rund 1,4 × MW (Verkaufsfaktor bis 1,65) und kaufte zu 1,0 × MW ein (rund +600 C je Fenster
 * ins Spiel gepumpt). Verkaufserlös an den Markt und Kaufpreis am Markt kommen jetzt aus derselben Rechenstelle (`lib/market/markt-preis-gleich.ts`):
 * wer an den Markt verkauft, bekommt höchstens den Marktwert, den der nächste Käufer für denselben Spieler zahlt. Abschläge (Kaderdruck,
 * Kasse im Minus, schwacher Teampassung) bleiben. Verkaufswert (VK) für Vertragsende, Draft-Vorrecht und Anzeige bleibt unberührt.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.marktPreisGleich`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_MARKT_PREIS_GLEICH` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MarktPreisGleich = "alt" | "neu";

export type MarktPreisGleichWechsel = RegelWechsel<MarktPreisGleich>;

export type MarktPreisGleichStempel = RegelStempel<MarktPreisGleich>;

export const MARKT_PREIS_GLEICH_VORGABE: MarktPreisGleich = "neu";

const kern = definiereRegelStempel<MarktPreisGleich>({
  feld: "marktPreisGleich",
  envName: "OLY_MARKT_PREIS_GLEICH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MARKT_PREIS_GLEICH_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const marktPreisGleichSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function marktPreisGleichStempelNachLaden(gameState: RegelStempelQuelle, schalter: MarktPreisGleich = marktPreisGleichSchalter()): MarktPreisGleichStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.marktPreisGleich`. Rein und idempotent. */
export function stempleMarktPreisGleich<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function marktPreisGleichFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): MarktPreisGleich {
  return kern.fuer(gameState, matchdayId);
}
